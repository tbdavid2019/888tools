import { applyPalette, GIFEncoder, quantize } from 'gifenc';
import { get2dContext } from '@/services/image/canvas';

/** Encode an array of HTMLCanvasElement frames into an animated GIF Blob. */
export async function encodeCanvasesToGif(
  frames: HTMLCanvasElement[],
  delayMs: number,
  onProgress?: (current: number, total: number) => void,
): Promise<Blob> {
  const gif = GIFEncoder();
  const safeDelay = Math.max(20, Math.round(delayMs));

  for (let i = 0; i < frames.length; i++) {
    const frame = frames[i];
    const { data } = get2dContext(frame).getImageData(0, 0, frame.width, frame.height);
    const palette = quantize(data, 256);
    const index = applyPalette(data, palette);
    gif.writeFrame(index, frame.width, frame.height, {
      palette,
      delay: safeDelay,
      repeat: i === 0
        ? 0
        : undefined,
    });
    onProgress?.(i + 1, frames.length);
    // Yield to browser event loop so progress UI stays responsive.
    await new Promise<void>(resolve => setTimeout(resolve, 0));
  }

  gif.finish();
  const bytes = gif.bytes();
  return new Blob([
    new Uint8Array(bytes),
  ], { type: 'image/gif' });
}
