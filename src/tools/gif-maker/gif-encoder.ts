import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { get2dContext } from '@/services/image/canvas';

export interface EncodeGifOptions {
  delayMs: number;
  onProgress?: (current: number, total: number) => void;
  signal?: AbortSignal;
  releaseFrames?: boolean;
}

/** Encode an array of HTMLCanvasElement frames into an animated GIF Blob. */
export async function encodeCanvasesToGif(
  frames: HTMLCanvasElement[],
  delayMsOrOptions: number | EncodeGifOptions,
  onProgressArg?: (current: number, total: number) => void,
): Promise<Blob> {
  if (frames.length === 0) {
    throw new Error('Cannot encode GIF: no frames provided');
  }

  const options: EncodeGifOptions = typeof delayMsOrOptions === 'number'
    ? { delayMs: delayMsOrOptions, onProgress: onProgressArg }
    : delayMsOrOptions;

  const gif = GIFEncoder();
  const safeDelay = Math.max(20, Math.round(Number.isFinite(options.delayMs) ? options.delayMs : 100));

  for (let i = 0; i < frames.length; i++) {
    if (options.signal?.aborted) {
      throw new DOMException('GIF encoding cancelled', 'AbortError');
    }

    const frame = frames[i];
    const width = frame.width;
    const height = frame.height;
    const { data } = get2dContext(frame).getImageData(0, 0, width, height);
    const palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, width, height, {
      palette,
      delay: safeDelay,
      repeat: i === 0
        ? 0
        : undefined,
    });
    if (options.releaseFrames) {
      frame.width = 0;
      frame.height = 0;
    }
    options.onProgress?.(i + 1, frames.length);
    // Yield to browser event loop so progress UI and cancel clicks stay responsive.
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  }

  gif.finish();
  const bytes = gif.bytes();
  return new Blob([
    new Uint8Array(bytes),
  ], { type: 'image/gif' });
}
