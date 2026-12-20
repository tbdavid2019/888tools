import { describe, expect, it, vi } from 'vitest';
import { encodeCanvasesToGif } from './gif-encoder';

function makeFakeCanvas(width: number, height: number, fill: [number, number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    data[i * 4] = fill[0];
    data[i * 4 + 1] = fill[1];
    data[i * 4 + 2] = fill[2];
    data[i * 4 + 3] = fill[3];
  }
  const canvas = {
    width,
    height,
    getContext: vi.fn(() => ({
      getImageData: () => ({ data, width, height }),
    })),
  };
  return canvas as unknown as HTMLCanvasElement;
}

describe('encodeCanvasesToGif', () => {
  it('rejects empty frame arrays', async () => {
    await expect(encodeCanvasesToGif([], 100)).rejects.toThrow(/no frames/i);
  });

  it('produces valid GIF89a bytes ending with trailer 0x3b and releases frames', async () => {
    const f1 = makeFakeCanvas(2, 2, [255, 0, 0, 255]);
    const f2 = makeFakeCanvas(2, 2, [0, 0, 255, 255]);
    const progress = vi.fn();

    const blob = await encodeCanvasesToGif([f1, f2], {
      delayMs: 5,
      onProgress: progress,
      releaseFrames: true,
    });

    expect(blob.type).toBe('image/gif');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(new TextDecoder().decode(bytes.slice(0, 6))).toBe('GIF89a');
    expect(bytes[bytes.length - 1]).toBe(0x3B);
    expect(progress).toHaveBeenCalledTimes(2);
    expect(f1.width).toBe(0);
    expect(f2.height).toBe(0);
  });

  it('aborts cleanly when signal is already aborted', async () => {
    const controller = new AbortController();
    controller.abort();
    const f1 = makeFakeCanvas(2, 2, [255, 0, 0, 255]);
    await expect(encodeCanvasesToGif([f1], { delayMs: 100, signal: controller.signal })).rejects.toThrow(/cancelled/i);
  });
});
