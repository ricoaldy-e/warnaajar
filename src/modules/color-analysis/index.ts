export { DEFAULT_DECODE_LIMITS, ImageDecodeError, decodeImage } from './decode';
export {
  DEFAULT_MAX_COLORS,
  MERGE_OKLAB_DISTANCE,
  MIN_OPAQUE_ALPHA,
  MIN_SWATCH_PIXEL_SHARE,
  extractColors,
} from './extract';
export { simulateCvd } from './simulate';
export { CONFLICT_MODES, analyzeColors } from './conflicts';
export { cssToSourcePixel, pickColor } from './picker';

// Nama alternatif yang dipakai adapter UI (src/lib/adapters).
export { decodeImage as decodeImageFile } from './decode';
export { extractColorsFromImage, pickColorFromImage } from './compat';
