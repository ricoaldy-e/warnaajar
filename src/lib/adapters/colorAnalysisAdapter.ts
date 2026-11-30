/* eslint-disable @typescript-eslint/no-unused-vars -- signatures retained for integration with Icul */
import type { ColorAnalysisResult, ColorSwatch, CvdMode } from '@/types';

// Modul 1 belum tergabung. Jangan mengganti hasil Icul dengan algoritma sementara.
export const MODULE_1_AVAILABLE = false;
export const MODULE_1_BLOCKER = 'Pemrosesan gambar belum tersedia: Modul 1 Icul belum terintegrasi. Coba lagi setelah integrasi Modul 1.';
export const MAX_INPUT_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_IMAGE_DIMENSION_PX = 4096;
export const DEFAULT_CONFLICT_THRESHOLD = 10;

export async function decodeImageFile(_file: Blob): Promise<ImageData> {
  throw new Error(MODULE_1_BLOCKER);
}
export function simulateCvd(_source: ImageData, _mode: CvdMode): ImageData {
  throw new Error(MODULE_1_BLOCKER);
}
export function extractColorsFromImage(_source: ImageData): ColorSwatch[] {
  throw new Error(MODULE_1_BLOCKER);
}
export function analyzeColors(_colors: ColorSwatch[], _threshold = DEFAULT_CONFLICT_THRESHOLD): ColorAnalysisResult {
  throw new Error(MODULE_1_BLOCKER);
}
export function pickColorFromImage(_source: ImageData, _x: number, _y: number): string | null {
  throw new Error(MODULE_1_BLOCKER);
}
