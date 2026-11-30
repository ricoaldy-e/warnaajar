export {
  analyzeColors,
  CONFLICT_MODES,
  decodeImageFile,
  extractColorsFromImage,
  pickColorFromImage,
  simulateCvd,
} from '@/modules/color-analysis';

// Nilai integrasi awal yang sudah dipakai UI; masih memerlukan kalibrasi tim.
export const DEFAULT_CONFLICT_THRESHOLD = 10;
