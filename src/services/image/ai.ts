import { createCanvas, get2dContext, loadImageFromBlob } from './canvas';

export interface AiProgressUpdate {
  stage: 'loading-runtime' | 'downloading' | 'inferring';
  file?: string;
  loaded?: number;
  total?: number;
  percent?: number;
}

export type ProgressCallback = (update: AiProgressUpdate) => void;

interface TransformersProgressEvent {
  status?: string;
  file?: string;
  loaded?: number;
  total?: number;
  progress?: number;
}

interface DisposableTensor {
  dispose?: () => void;
}

interface ModnetOutputTensor extends DisposableTensor {
  mul: (value: number) => ModnetOutputTensor & { to: (dtype: string) => unknown };
}

interface RawImageLike {
  width: number;
  height: number;
  channels: number;
  data: Uint8Array | Uint8ClampedArray;
  resize: (width: number, height: number) => Promise<RawImageLike>;
}

interface ModnetHandle {
  RawImage: {
    fromCanvas: (canvas: HTMLCanvasElement) => RawImageLike;
    fromTensor: (tensor: unknown) => RawImageLike;
  };
  model: (inputs: Record<string, unknown>) => Promise<{ output: ModnetOutputTensor[] }>;
  processor: (image: RawImageLike) => Promise<{ pixel_values: DisposableTensor }>;
}

type UpscalerPipeline = (input: string | HTMLCanvasElement) => Promise<RawImageLike>;

let modnetPromise: Promise<ModnetHandle> | null = null;
let upscalerPromise: Promise<UpscalerPipeline> | null = null;
const modnetListeners = new Set<ProgressCallback>();
const upscalerListeners = new Set<ProgressCallback>();

// Serialize all local AI inference calls so concurrent uploads do not corrupt shared ONNX sessions.
let inferenceQueue: Promise<unknown> = Promise.resolve();

function runQueuedInference<T>(task: () => Promise<T>): Promise<T> {
  const result = inferenceQueue.then(task, task);
  inferenceQueue = result.catch(() => undefined);
  return result;
}

/** Detect whether WebGPU is available in the current browser runtime. */
export function isWebGpuAvailable(): boolean {
  return typeof navigator !== 'undefined' && 'gpu' in navigator && Boolean((navigator as Navigator & { gpu?: unknown }).gpu);
}

/** Convert an interleaved 1-, 3-, or 4-channel tensor buffer into RGBA pixel bytes. */
export function rawImageDataToRgba(
  data: Uint8Array | Uint8ClampedArray,
  width: number,
  height: number,
  channels: number,
): Uint8ClampedArray {
  const totalPixels = width * height;
  if (channels === 4) {
    return new Uint8ClampedArray(data.subarray(0, totalPixels * 4));
  }
  const rgba = new Uint8ClampedArray(totalPixels * 4);
  if (channels === 1) {
    for (let i = 0; i < totalPixels; i++) {
      const lum = data[i];
      rgba[i * 4] = lum;
      rgba[i * 4 + 1] = lum;
      rgba[i * 4 + 2] = lum;
      rgba[i * 4 + 3] = 255;
    }
    return rgba;
  }
  if (channels === 3) {
    for (let i = 0; i < totalPixels; i++) {
      rgba[i * 4] = data[i * 3];
      rgba[i * 4 + 1] = data[i * 3 + 1];
      rgba[i * 4 + 2] = data[i * 3 + 2];
      rgba[i * 4 + 3] = 255;
    }
    return rgba;
  }
  throw new Error(`Unsupported image channel count: ${channels}`);
}

/** Apply a single- or multi-channel alpha matte multiplicatively to RGBA pixel data. */
export function applyAlphaMask(
  pixels: Uint8ClampedArray,
  maskData: Uint8Array | Uint8ClampedArray,
  maskChannels = 1,
): void {
  const safeChannels = Math.max(1, maskChannels);
  const pixelCount = Math.min(Math.floor(maskData.length / safeChannels), Math.floor(pixels.length / 4));
  for (let i = 0; i < pixelCount; i++) {
    const maskValue = maskData[i * safeChannels];
    pixels[i * 4 + 3] = Math.round((pixels[i * 4 + 3] * maskValue) / 255);
  }
}

function broadcast(listeners: Set<ProgressCallback>, update: AiProgressUpdate): void {
  for (const listener of listeners) {
    listener(update);
  }
}

async function loadTransformersRuntime() {
  const transformers = await import('@huggingface/transformers');
  transformers.env.allowLocalModels = false;
  transformers.env.useBrowserCache = true;
  return transformers;
}

function forwardProgress(listeners: Set<ProgressCallback>) {
  return (event: TransformersProgressEvent) => {
    if (event.status === 'progress' && event.total && event.loaded !== undefined) {
      broadcast(listeners, {
        stage: 'downloading',
        file: event.file,
        loaded: event.loaded,
        total: event.total,
        percent: Math.round((event.loaded / event.total) * 100),
      });
    }
  };
}

async function getModnet(onProgress?: ProgressCallback): Promise<ModnetHandle> {
  if (onProgress) {
    modnetListeners.add(onProgress);
  }
  try {
    if (!modnetPromise) {
      modnetPromise = (async () => {
        broadcast(modnetListeners, { stage: 'loading-runtime' });
        const { AutoModel, AutoProcessor, RawImage } = await loadTransformersRuntime();
        const progress_callback = forwardProgress(modnetListeners);
        // MODNet runs on WASM for reliable alpha matte output across browsers.
        const model = await AutoModel.from_pretrained('Xenova/modnet', {
          dtype: 'fp32',
          device: 'wasm',
          progress_callback,
        });
        const processor = await AutoProcessor.from_pretrained('Xenova/modnet', {
          progress_callback,
        });
        return { RawImage, model, processor } as unknown as ModnetHandle;
      })().catch((err) => {
        modnetPromise = null;
        throw err;
      });
    }
    return await modnetPromise;
  }
  finally {
    if (onProgress) {
      modnetListeners.delete(onProgress);
    }
  }
}

/** Remove background locally in the browser using MODNet (Apache-2.0, portrait-tuned). */
export async function removeBackgroundWithModnet(
  file: Blob,
  onProgress?: ProgressCallback,
): Promise<HTMLCanvasElement> {
  return runQueuedInference(async () => {
    const { RawImage, model, processor } = await getModnet(onProgress);
    onProgress?.({ stage: 'inferring' });

    const loaded = await loadImageFromBlob(file);
    let pixelValues: DisposableTensor | undefined;
    let outputTensor: ModnetOutputTensor | undefined;
    let scaledTensor: (ModnetOutputTensor & { to: (dtype: string) => unknown }) | undefined;
    try {
      // Draw through HTMLImageElement first so EXIF orientation matches the output canvas 1:1.
      const canvas = createCanvas(loaded.width, loaded.height);
      const ctx = get2dContext(canvas);
      ctx.drawImage(loaded.img, 0, 0, canvas.width, canvas.height);

      const raw = RawImage.fromCanvas(canvas);
      const processed = await processor(raw);
      pixelValues = processed.pixel_values;
      const inference = await model({ input: pixelValues });
      outputTensor = inference.output[0];
      scaledTensor = outputTensor.mul(255);
      const uint8Tensor = scaledTensor.to('uint8');
      const mask = await RawImage.fromTensor(uint8Tensor).resize(canvas.width, canvas.height);
      if (uint8Tensor && typeof (uint8Tensor as DisposableTensor).dispose === 'function') {
        (uint8Tensor as DisposableTensor).dispose?.();
      }

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      applyAlphaMask(imageData.data, mask.data, mask.channels);
      ctx.putImageData(imageData, 0, 0);
      return canvas;
    }
    finally {
      scaledTensor?.dispose?.();
      outputTensor?.dispose?.();
      pixelValues?.dispose?.();
      loaded.revoke();
    }
  });
}

/** Remove background via @imgly/background-removal with WebGPU→CPU fallback and serialized execution. */
export async function removeBackgroundWithImgly(
  file: Blob,
  onProgress?: ProgressCallback,
): Promise<Blob> {
  return runQueuedInference(async () => {
    onProgress?.({ stage: 'loading-runtime' });
    const { removeBackground } = await import('@imgly/background-removal');
    const progress = (key: string, current: number, total: number) => {
      if (total > 0) {
        onProgress?.({
          stage: key.includes('compute') ? 'inferring' : 'downloading',
          file: key,
          loaded: current,
          total,
          percent: Math.round((current / total) * 100),
        });
      }
    };
    const preferredDevice = isWebGpuAvailable() ? 'gpu' : 'cpu';
    try {
      return await removeBackground(file, {
        device: preferredDevice,
        model: 'isnet',
        progress,
      });
    }
    catch (err) {
      if (preferredDevice === 'gpu') {
        onProgress?.({ stage: 'loading-runtime' });
        return await removeBackground(file, {
          device: 'cpu',
          model: 'isnet',
          progress,
        });
      }
      throw err;
    }
  });
}

async function getUpscaler(onProgress?: ProgressCallback): Promise<UpscalerPipeline> {
  if (onProgress) {
    upscalerListeners.add(onProgress);
  }
  try {
    if (!upscalerPromise) {
      upscalerPromise = (async () => {
        broadcast(upscalerListeners, { stage: 'loading-runtime' });
        const { pipeline } = await loadTransformersRuntime();
        return pipeline('image-to-image', 'Xenova/swin2SR-lightweight-x2-64', {
          dtype: 'fp32',
          device: 'wasm',
          progress_callback: forwardProgress(upscalerListeners),
        }) as unknown as Promise<UpscalerPipeline>;
      })().catch((err) => {
        upscalerPromise = null;
        throw err;
      });
    }
    return await upscalerPromise;
  }
  finally {
    if (onProgress) {
      upscalerListeners.delete(onProgress);
    }
  }
}

/** Upscale an image 2x locally using Swin2SR lightweight (Apache-2.0). */
export async function upscaleImage2x(
  file: Blob,
  onProgress?: ProgressCallback,
): Promise<HTMLCanvasElement> {
  return runQueuedInference(async () => {
    const upscaler = await getUpscaler(onProgress);
    onProgress?.({ stage: 'inferring' });

    const url = URL.createObjectURL(file);
    try {
      const out = await upscaler(url);
      const rgba = rawImageDataToRgba(out.data, out.width, out.height, out.channels);
      const sourceCanvas = document.createElement('canvas');
      sourceCanvas.width = out.width;
      sourceCanvas.height = out.height;
      get2dContext(sourceCanvas).putImageData(new ImageData(rgba, out.width, out.height), 0, 0);

      const targetCanvas = createCanvas(out.width, out.height);
      if (targetCanvas.width === sourceCanvas.width && targetCanvas.height === sourceCanvas.height) {
        return sourceCanvas;
      }
      get2dContext(targetCanvas).drawImage(sourceCanvas, 0, 0, targetCanvas.width, targetCanvas.height);
      sourceCanvas.width = 0;
      sourceCanvas.height = 0;
      return targetCanvas;
    }
    finally {
      URL.revokeObjectURL(url);
    }
  });
}
