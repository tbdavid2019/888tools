import { createCanvas, get2dContext, loadImageFromBlob } from './canvas';

export interface AiProgressUpdate {
  stage: 'loading-runtime' | 'downloading' | 'inferring';
  file?: string;
  loaded?: number;
  total?: number;
  percent?: number;
}

type ProgressCallback = (update: AiProgressUpdate) => void;

interface TransformersProgressEvent {
  status?: string;
  file?: string;
  loaded?: number;
  total?: number;
  progress?: number;
}

interface ModnetHandle {
  RawImage: typeof import('@huggingface/transformers')['RawImage'];
  model: (inputs: Record<string, unknown>) => Promise<{ output: any }>;
  processor: (image: any) => Promise<{ pixel_values: unknown }>;
}

let modnetPromise: Promise<ModnetHandle> | null = null;
let upscalerPromise: Promise<any> | null = null;

async function loadTransformersRuntime() {
  const transformers = await import('@huggingface/transformers');
  transformers.env.allowLocalModels = false;
  transformers.env.useBrowserCache = true;
  return transformers;
}

function forwardProgress(onProgress?: ProgressCallback) {
  return (event: TransformersProgressEvent) => {
    if (!onProgress) {
      return;
    }
    if (event.status === 'progress' && event.total && event.loaded !== undefined) {
      onProgress({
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
  if (!modnetPromise) {
    modnetPromise = (async () => {
      onProgress?.({ stage: 'loading-runtime' });
      const { AutoModel, AutoProcessor, RawImage } = await loadTransformersRuntime();
      const progress_callback = forwardProgress(onProgress);
      // MODNet runs on WASM for reliable alpha matte output across browsers.
      const model = await AutoModel.from_pretrained('Xenova/modnet', {
        dtype: 'fp32',
        device: 'wasm',
        progress_callback,
      });
      const processor = await AutoProcessor.from_pretrained('Xenova/modnet', {
        progress_callback,
      });
      return { RawImage, model, processor };
    })().catch((err) => {
      modnetPromise = null;
      throw err;
    });
  }
  return modnetPromise;
}

/** Remove background locally in the browser using MODNet (Apache-2.0, portrait-tuned). */
export async function removeBackgroundWithModnet(
  file: Blob,
  onProgress?: ProgressCallback,
): Promise<HTMLCanvasElement> {
  const { RawImage, model, processor } = await getModnet(onProgress);
  onProgress?.({ stage: 'inferring' });

  const loaded = await loadImageFromBlob(file);
  try {
    const raw = await RawImage.fromURL(loaded.url);
    const { pixel_values } = await processor(raw);
    const { output } = await model({ input: pixel_values });
    const mask = await RawImage.fromTensor(output[0].mul(255).to('uint8')).resize(raw.width, raw.height);

    const canvas = createCanvas(raw.width, raw.height);
    const ctx = get2dContext(canvas);
    ctx.drawImage(loaded.img, 0, 0, raw.width, raw.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imageData.data;
    const maskData = mask.data;
    const len = Math.min(maskData.length, pixels.length / 4);
    for (let i = 0; i < len; i++) {
      pixels[i * 4 + 3] = maskData[i];
    }
    ctx.putImageData(imageData, 0, 0);
    return canvas;
  }
  finally {
    loaded.revoke();
  }
}

async function getUpscaler(onProgress?: ProgressCallback) {
  if (!upscalerPromise) {
    upscalerPromise = (async () => {
      onProgress?.({ stage: 'loading-runtime' });
      const { pipeline } = await loadTransformersRuntime();
      return pipeline('image-to-image', 'Xenova/swin2SR-lightweight-x2-64', {
        dtype: 'fp32',
        device: 'wasm',
        progress_callback: forwardProgress(onProgress),
      });
    })().catch((err) => {
      upscalerPromise = null;
      throw err;
    });
  }
  return upscalerPromise;
}

/** Upscale an image 2x locally using Swin2SR lightweight (Apache-2.0). */
export async function upscaleImage2x(
  file: Blob,
  onProgress?: ProgressCallback,
): Promise<HTMLCanvasElement> {
  const upscaler = await getUpscaler(onProgress);
  onProgress?.({ stage: 'inferring' });

  const url = URL.createObjectURL(file);
  try {
    const out = await upscaler(url);
    const canvas = createCanvas(out.width, out.height);
    const ctx = get2dContext(canvas);

    let rgba: Uint8ClampedArray;
    if (out.channels === 4) {
      rgba = new Uint8ClampedArray(out.data);
    }
    else {
      const totalPixels = out.width * out.height;
      rgba = new Uint8ClampedArray(totalPixels * 4);
      for (let i = 0; i < totalPixels; i++) {
        rgba[i * 4] = out.data[i * out.channels];
        rgba[i * 4 + 1] = out.data[i * out.channels + 1];
        rgba[i * 4 + 2] = out.data[i * out.channels + 2];
        rgba[i * 4 + 3] = 255;
      }
    }

    ctx.putImageData(new ImageData(rgba, out.width, out.height), 0, 0);
    return canvas;
  }
  finally {
    URL.revokeObjectURL(url);
  }
}
