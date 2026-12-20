declare module 'gifenc' {
  export type GifFormat = 'rgb565' | 'rgb444' | 'rgba4444';

  export interface PaletteOptions {
    format?: GifFormat;
    oneBitAlpha?: boolean | number;
    clearAlpha?: boolean;
    clearAlphaThreshold?: number;
    clearAlphaColor?: number;
    useSqrt?: boolean;
  }

  export interface WriteFrameOptions {
    palette?: number[][];
    delay?: number;
    repeat?: number;
    transparent?: boolean;
    transparentIndex?: number;
    dispose?: number;
    first?: boolean;
    colorDepth?: number;
  }

  export interface GifEncoderInstance {
    readonly buffer: ArrayBufferLike;
    stream: unknown;
    writeHeader: () => void;
    writeFrame: (index: Uint8Array | Uint8ClampedArray, width: number, height: number, options?: WriteFrameOptions) => void;
    finish: () => void;
    reset: () => void;
    bytes: () => Uint8Array;
    bytesView: () => Uint8Array;
  }

  export function GIFEncoder(options?: { auto?: boolean; initialCapacity?: number }): GifEncoderInstance;
  export function quantize(rgba: Uint8ClampedArray | Uint8Array, maxColors: number, options?: PaletteOptions): number[][];
  export function applyPalette(rgba: Uint8ClampedArray | Uint8Array, palette: number[][], format?: GifFormat): Uint8Array;
  export function prequantize(rgba: Uint8ClampedArray | Uint8Array, options?: PaletteOptions): void;
  export function nearestColorIndex(color: number[], palette: number[][]): number;
  export function nearestColor(color: number[], palette: number[][]): number[];
  export function nearestColorIndexWithDistance(color: number[], palette: number[][]): [number, number];
  export function snapColorsToPalette(palette: number[][], knownColors: number[][], threshold?: number): void;
  export default GIFEncoder;
}
