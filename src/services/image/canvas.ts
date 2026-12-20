export interface LoadedImage {
  img: HTMLImageElement;
  url: string;
  width: number;
  height: number;
  revoke: () => void;
}

export const MAX_CANVAS_SIDE = 8192;
export const MAX_CANVAS_PIXELS = 16_777_216;

/** Scale dimensions proportionally to fit within safe browser canvas limits (iOS Safari 16.7 MP). */
export function fitWithinCanvasLimits(
  width: number,
  height: number,
  maxSide = MAX_CANVAS_SIDE,
  maxPixels = MAX_CANVAS_PIXELS,
): { width: number; height: number; scaled: boolean } {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  let scale = 1;

  if (safeW > maxSide || safeH > maxSide) {
    scale = Math.min(scale, maxSide / Math.max(safeW, safeH));
  }
  const pixels = safeW * safeH;
  if (pixels > maxPixels) {
    scale = Math.min(scale, Math.sqrt(maxPixels / pixels));
  }

  if (scale >= 1) {
    return { width: safeW, height: safeH, scaled: false };
  }
  return {
    width: Math.max(1, Math.floor(safeW * scale)),
    height: Math.max(1, Math.floor(safeH * scale)),
    scaled: true,
  };
}

/** Load an image File/Blob into an HTMLImageElement along with a revoke helper. */
export function loadImageFromBlob(file: Blob): Promise<LoadedImage> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        img,
        url,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        revoke: () => URL.revokeObjectURL(url),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error(`Failed to load image (${file.type || 'unknown type'}, ${file.size} bytes)`));
    };
    img.src = url;
  });
}

/** Create a canvas clamped to safe pixel dimensions. */
export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const fitted = fitWithinCanvasLimits(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = fitted.width;
  canvas.height = fitted.height;
  return canvas;
}

/** Get a non-null 2D rendering context from a canvas. */
export function get2dContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context');
  }
  return ctx;
}

/** Encode a canvas to a Blob, rejecting if encoding returns null. */
export function canvasToBlob(canvas: HTMLCanvasElement, type = 'image/png', quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error(`Failed to encode image as ${type}`));
        return;
      }
      resolve(blob);
    }, type, quality);
  });
}

/** Check whether the current browser can encode the given canvas MIME type. */
export function isCanvasMimeSupported(mimeType: string): boolean {
  if (typeof document === 'undefined') {
    return false;
  }
  const probe = document.createElement('canvas');
  probe.width = 1;
  probe.height = 1;
  return probe.toDataURL(mimeType).startsWith(`data:${mimeType}`);
}

/** Map an image MIME type to a standard file extension. */
export function getExtensionForMime(mimeType: string): string {
  const map: Record<string, string> = {
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp',
    'image/avif': 'avif',
    'image/gif': 'gif',
  };
  return map[mimeType] ?? 'png';
}

/** Deduplicate filenames inside a ZIP archive so entries never silently overwrite each other. */
export function dedupeZipNames(names: string[]): string[] {
  const used = new Map<string, number>();
  return names.map((rawName) => {
    const count = used.get(rawName) ?? 0;
    used.set(rawName, count + 1);
    if (count === 0) {
      return rawName;
    }
    const dotIndex = rawName.lastIndexOf('.');
    const base = dotIndex > 0 ? rawName.slice(0, dotIndex) : rawName;
    const ext = dotIndex > 0 ? rawName.slice(dotIndex) : '';
    let candidate = `${base}-${count + 1}${ext}`;
    while (used.has(candidate)) {
      const next = (used.get(rawName) ?? count + 1) + 1;
      used.set(rawName, next);
      candidate = `${base}-${next}${ext}`;
    }
    used.set(candidate, 1);
    return candidate;
  });
}

/** Trigger a browser download for a Blob and revoke its temporary object URL. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Package multiple Blobs into a ZIP archive (with filename deduplication) and trigger download. */
export async function downloadZip(items: Array<{ blob: Blob; name: string }>, zipName: string): Promise<void> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  const uniqueNames = dedupeZipNames(items.map(item => item.name));
  for (let i = 0; i < items.length; i++) {
    zip.file(uniqueNames[i], items[i].blob);
  }
  const archive = await zip.generateAsync({ type: 'blob' });
  downloadBlob(archive, zipName);
}

/** Strip the trailing file extension from a filename. */
export function getBaseName(filename: string): string {
  return filename.replace(/\.[^.]+$/, '') || 'image';
}

/** Format a byte count into a human-readable string. */
export function formatBytes(bytes: number): string {
  if (bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  if (unitIndex === 0) {
    return `${Math.round(value)} B`;
  }
  return `${value.toFixed(unitIndex === 1 ? 1 : 2)} ${units[unitIndex]}`;
}

/** Draw an image onto a canvas rectangle using CSS object-fit: cover cropping. */
export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLCanvasElement,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const srcW = source instanceof HTMLImageElement
    ? (source.naturalWidth || source.width)
    : source.width;
  const srcH = source instanceof HTMLImageElement
    ? (source.naturalHeight || source.height)
    : source.height;
  if (srcW <= 0 || srcH <= 0) {
    return;
  }
  const scale = Math.max(width / srcW, height / srcH);
  const drawW = srcW * scale;
  const drawH = srcH * scale;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.drawImage(source, x + (width - drawW) / 2, y + (height - drawH) / 2, drawW, drawH);
  ctx.restore();
}

/** Check whether a File is a supported raster image by MIME type or filename extension. */
export function isSupportedImageFile(file: File, allowHeic = false): boolean {
  const mime = file.type.toLowerCase();
  if (mime === 'image/svg+xml') {
    return false;
  }
  if (mime.startsWith('image/')) {
    return true;
  }
  const extPattern = allowHeic
    ? /\.(?:png|jpe?g|webp|avif|bmp|gif|hei[cf])$/i
    : /\.(?:png|jpe?g|webp|avif|bmp|gif)$/i;
  return extPattern.test(file.name);
}
