import { describe, expect, it } from 'vitest';
import {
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
  });

  it('maps MIME types to extensions with png fallback', () => {
    expect(getExtensionForMime('image/jpeg')).toBe('jpg');
    expect(getExtensionForMime('image/webp')).toBe('webp');
    expect(getExtensionForMime('image/avif')).toBe('avif');
    expect(getExtensionForMime('application/octet-stream')).toBe('png');
  });

  it('validates image files by MIME type or extension', () => {
    const pngFile = new File([''], 'test.png', { type: 'image/png' });
    const heicFile = new File([''], 'IMG_0001.HEIC', { type: '' });
    const txtFile = new File([''], 'notes.txt', { type: 'text/plain' });

    expect(isSupportedImageFile(pngFile)).toBe(true);
    expect(isSupportedImageFile(heicFile, false)).toBe(false);
    expect(isSupportedImageFile(heicFile, true)).toBe(true);
    expect(isSupportedImageFile(txtFile, true)).toBe(false);
  });
});
