// Lapisan kompatibilitas untuk adapter sementara Modul 4 (signature sama dengan colorAnalysisAdapter Nepa).
// Hanya meneruskan ke fungsi inti; tidak menambah default atau mengubah perilaku fungsi inti.
import type { ColorSwatch } from '@/types';
import { extractColors } from './extract';
import { pickColor } from './picker';

/** `extractColors` dengan `maxColors` posisional. Tanpa nilai: default fungsi inti (`DEFAULT_MAX_COLORS`). */
export function extractColorsFromImage(source: ImageData, maxColors?: number): ColorSwatch[] {
  return extractColors(source, { maxColors });
}

/**
 * `pickColor` yang mengembalikan `null` alih-alih melempar `RangeError` (di luar gambar, piksel transparan,
 * koordinat bukan finite, ImageData tidak valid atau non-sRGB). Koordinat desimal dibulatkan ke bawah.
 * Error selain `RangeError` (mis. `TypeError` karena `source` bukan ImageData) tetap dilempar.
 */
export function pickColorFromImage(source: ImageData, x: number, y: number): string | null {
  try {
    return pickColor(source, Math.floor(x), Math.floor(y));
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
