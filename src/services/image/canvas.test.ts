import { describe, expect, it } from 'vitest';
import {
  dedupeZipNames,
  fitWithinCanvasLimits,
  formatBytes,
  getBaseName,
  getExtensionForMime,
  isSupportedImageFile,
} from './canvas';

describe('image canvas helpers', () => {
  it('strips trailing extensions cleanly', () => {
    expect(getBaseName('photo.jpg')).toBe('photo');
    expect(getBaseName('my.archive.photo.webp')).toBe('my.archive.photo');
    expect(getBaseName('noext')).toBe('noext');
  });

  it('formats byte sizes across units', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(2 * 1024 * 1024)).toBe('2.00 MB');
    expect(formatBytes(3 * 1024 * 1024 * 1024)).toBe('3.00 GB');
  });

  it('maps MIME types to extensions with png fallback', () => {
    expect(getExtensionForMime('image/jpeg')).toBe('jpg');
    expect(getExtensionForMime('image/webp')).toBe('webp');
    expect(getExtensionForMime('image/avif')).toBe('avif');
    expect(getExtensionForMime('application/octet-stream')).toBe('png');
  });

  it('validates raster image files by MIME type or extension and excludes SVG', () => {
    const pngFile = new File([''], 'test.png', { type: 'image/png' });
    const heicFile = new File([''], 'IMG_0001.HEIC', { type: '' });
    const heifFile = new File([''], 'IMG_0002.heif', { type: '' });
    const svgFile = new File(['<svg></svg>'], 'icon.svg', { type: 'image/svg+xml' });
    const txtFile = new File([''], 'notes.txt', { type: 'text/plain' });

    expect(isSupportedImageFile(pngFile)).toBe(true);
    expect(isSupportedImageFile(heicFile, false)).toBe(false);
    expect(isSupportedImageFile(heicFile, true)).toBe(true);
    expect(isSupportedImageFile(heifFile, true)).toBe(true);
    expect(isSupportedImageFile(svgFile, true)).toBe(false);
    expect(isSupportedImageFile(txtFile, true)).toBe(false);
  });

  it('deduplicates colliding ZIP filenames', () => {
    expect(dedupeZipNames(['photo.png', 'photo.png', 'photo.png', 'other.jpg'])).toEqual([
      'photo.png',
      'photo-2.png',
      'photo-3.png',
      'other.jpg',
    ]);
    expect(dedupeZipNames(['noext', 'noext'])).toEqual(['noext', 'noext-2']);
  });

  it('clamps oversized canvas dimensions within safe browser limits', () => {
    const small = fitWithinCanvasLimits(800, 600);
    expect(small).toEqual({ width: 800, height: 600, scaled: false });

    const wide = fitWithinCanvasLimits(20000, 2000);
    expect(wide.scaled).toBe(true);
    expect(wide.width).toBeLessThanOrEqual(8192);
    expect(wide.width * wide.height).toBeLessThanOrEqual(16_777_216);

    const huge = fitWithinCanvasLimits(6000, 6000);
    expect(huge.scaled).toBe(true);
    expect(huge.width * huge.height).toBeLessThanOrEqual(16_777_216);
  });
});
