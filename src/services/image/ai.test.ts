import { describe, expect, it } from 'vitest';
import { applyAlphaMask, rawImageDataToRgba } from './ai';

describe('image AI tensor helpers', () => {
  it('converts 1-channel grayscale data without reading adjacent pixels', () => {
    const gray = new Uint8Array([10, 128, 250, 0]);
    const rgba = rawImageDataToRgba(gray, 2, 2, 1);
    expect(Array.from(rgba)).toEqual([
      10, 10, 10, 255,
      128, 128, 128, 255,
      250, 250, 250, 255,
      0, 0, 0, 255,
    ]);
  });

  it('converts 3-channel RGB data to RGBA with opaque alpha', () => {
    const rgb = new Uint8Array([1, 2, 3, 4, 5, 6]);
    const rgba = rawImageDataToRgba(rgb, 2, 1, 3);
    expect(Array.from(rgba)).toEqual([
      1, 2, 3, 255,
      4, 5, 6, 255,
    ]);
  });

  it('passes through 4-channel RGBA data cleanly', () => {
    const input = new Uint8Array([10, 20, 30, 40]);
    const rgba = rawImageDataToRgba(input, 1, 1, 4);
    expect(Array.from(rgba)).toEqual([10, 20, 30, 40]);
  });

  it('throws on unsupported channel counts', () => {
    expect(() => rawImageDataToRgba(new Uint8Array([1, 2]), 1, 1, 2)).toThrow(/Unsupported image channel count: 2/);
  });

  it('applies alpha mask multiplicatively and respects mask channel stride', () => {
    const pixels = new Uint8ClampedArray([
      255, 0, 0, 255,
      0, 255, 0, 128,
      0, 0, 255, 0,
    ]);
    const mask = new Uint8Array([255, 0, 128, 99, 255, 99]);
    applyAlphaMask(pixels, mask, 2);
    expect(pixels[3]).toBe(255);
    expect(pixels[7]).toBe(64);
    expect(pixels[11]).toBe(0);
  });
});
