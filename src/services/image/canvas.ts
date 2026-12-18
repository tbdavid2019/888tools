export interface LoadedImage {
  img: HTMLImageElement;
  url: string;
  width: number;
  height: number;
  revoke: () => void;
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
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err instanceof Error
        ? err
        : new Error('Failed to load image'));
    };
    img.src = url;
  });
}

/** Create a canvas with the specified pixel dimensions. */
export function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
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

/** Trigger a browser download for a Blob and revoke its temporary object URL. */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

/** Package multiple Blobs into a ZIP archive and trigger download. */
export async function downloadZip(items: Array<{ blob: Blob; name: string }>, zipName: string): Promise<void> {
  const { default: JSZip } = await import('jszip');
  const zip = new JSZip();
  for (const item of items) {
    zip.file(item.name, item.blob);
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
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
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

/** Check whether a File is a supported image by MIME type or filename extension. */
export function isSupportedImageFile(file: File, allowHeic = false): boolean {
  if (file.type.startsWith('image/')) {
    return true;
  }
  const extPattern = allowHeic
    ? /\.(?:png|jpe?g|webp|avif|bmp|gif|heic)$/i
    : /\.(?:png|jpe?g|webp|avif|bmp|gif)$/i;
  return extPattern.test(file.name);
}
