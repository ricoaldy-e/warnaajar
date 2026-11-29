/**
 * Adapter sementara Modul 1 (Icul — Image Processing & Color Analysis) untuk pengembangan UI Modul 4.
 * Saat `src/modules/color-analysis` selesai, ganti implementasi di file ini dengan impor langsung dari modul 1.
 */
import { differenceCiede2000 } from 'culori';
import type {
  ColorAnalysisResult,
  ColorConflict,
  ColorSwatch,
  CvdMode,
  SimulatedMode,
} from '@/types';

export const IS_COLOR_ADAPTER_MOCK = true;
export const MAX_INPUT_FILE_BYTES = 5 * 1024 * 1024; // 5 MB (PRD §5 FR-01)
export const MAX_IMAGE_DIMENSION_PX = 4096;
export const DEFAULT_CONFLICT_THRESHOLD = 10;

const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg']);
const SIMULATED_MODES: readonly SimulatedMode[] = [
  'protan',
  'deutan',
  'tritan',
  'grayscale',
];

const ciede2000 = differenceCiede2000();

// Matriks aproksimasi Machado (severity 1.0) di ruang linear RGB.
const CVD_MATRICES: Record<
  Exclude<SimulatedMode, 'grayscale'>,
  readonly [
    readonly [number, number, number],
    readonly [number, number, number],
    readonly [number, number, number],
  ]
> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

function srgbToLinear(c: number): number {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  const clamped = Math.max(0, Math.min(1, c));
  const v =
    clamped <= 0.0031308
      ? clamped * 12.92
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return Math.round(v * 255);
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, '0')
      .toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function transformRgb(
  r: number,
  g: number,
  b: number,
  mode: CvdMode,
): [number, number, number] {
  if (mode === 'normal') return [r, g, b];
  const lr = srgbToLinear(r);
  const lg = srgbToLinear(g);
  const lb = srgbToLinear(b);

  if (mode === 'grayscale') {
    const lum = 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
    const s = linearToSrgb(lum);
    return [s, s, s];
  }

  const m = CVD_MATRICES[mode];
  return [
    linearToSrgb(m[0][0] * lr + m[0][1] * lg + m[0][2] * lb),
    linearToSrgb(m[1][0] * lr + m[1][1] * lg + m[1][2] * lb),
    linearToSrgb(m[2][0] * lr + m[2][1] * lg + m[2][2] * lb),
  ];
}

export async function decodeImageFile(file: Blob): Promise<ImageData> {
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    throw new Error(
      'Format file tidak didukung. Gunakan gambar PNG atau JPEG yang valid.',
    );
  }
  if (file.size === 0) {
    throw new Error('File gambar kosong atau rusak.');
  }
  if (file.size > MAX_INPUT_FILE_BYTES) {
    throw new Error('Ukuran file melebihi batas 5 MB.');
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error(
      'Gambar tidak dapat didekode. Pastikan file PNG/JPEG tidak rusak.',
    );
  }

  try {
    const longest = Math.max(bitmap.width, bitmap.height);
    const scale =
      longest > MAX_IMAGE_DIMENSION_PX ? MAX_IMAGE_DIMENSION_PX / longest : 1;
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D tidak tersedia pada browser ini.');
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    return ctx.getImageData(0, 0, width, height);
  } finally {
    bitmap.close();
  }
}

export function simulateCvd(source: ImageData, mode: CvdMode): ImageData {
  const out = new ImageData(
    new Uint8ClampedArray(source.data),
    source.width,
    source.height,
  );
  if (mode === 'normal') return out;

  const data = out.data;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue;
    const [nr, ng, nb] = transformRgb(data[i], data[i + 1], data[i + 2], mode);
    data[i] = nr;
    data[i + 1] = ng;
    data[i + 2] = nb;
  }
  return out;
}

export function extractColorsFromImage(
  source: ImageData,
  maxColors = 8,
): ColorSwatch[] {
  const counts = new Map<string, number>();
  const { data, width, height } = source;
  const totalPixels = width * height;
  const step = Math.max(1, Math.floor(totalPixels / 40_000));

  for (let p = 0; p < totalPixels; p += step) {
    const idx = p * 4;
    if (data[idx + 3] < 128) continue;
    // Kuantisasi ringan per 8 level untuk meredam anti-aliasing/kompresi JPEG.
    const qr = Math.min(255, Math.round(data[idx] / 8) * 8);
    const qg = Math.min(255, Math.round(data[idx + 1] / 8) * 8);
    const qb = Math.min(255, Math.round(data[idx + 2] / 8) * 8);
    const hex = rgbToHex(qr, qg, qb);
    counts.set(hex, (counts.get(hex) ?? 0) + 1);
  }

  // Ambil warna yang cukup dominan lalu gabungkan yang sangat mirip.
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const selected: string[] = [];

  for (const [hex] of sorted) {
    const tooClose = selected.some((existing) => ciede2000(existing, hex) < 6);
    if (!tooClose) {
      selected.push(hex);
      if (selected.length >= maxColors) break;
    }
  }

  return selected.map((hex, index) => ({
    id: `c${index + 1}`,
    hex,
  }));
}

export function analyzeColors(
  colors: ColorSwatch[],
  threshold = DEFAULT_CONFLICT_THRESHOLD,
): ColorAnalysisResult {
  const conflicts: ColorConflict[] = [];

  for (const mode of SIMULATED_MODES) {
    const simulatedHex = colors.map((swatch) => {
      const [r, g, b] = hexToRgb(swatch.hex);
      const [sr, sg, sb] = transformRgb(r, g, b, mode);
      return rgbToHex(sr, sg, sb);
    });

    for (let i = 0; i < colors.length; i++) {
      for (let j = i + 1; j < colors.length; j++) {
        const deltaE = Number(
          ciede2000(simulatedHex[i], simulatedHex[j]).toFixed(2),
        );
        if (Number.isFinite(deltaE) && deltaE < threshold) {
          conflicts.push({
            colorAId: colors[i].id,
            colorBId: colors[j].id,
            mode,
            deltaE,
          });
        }
      }
    }
  }

  return {
    colors,
    conflicts,
    threshold,
  };
}

export function pickColorFromImage(
  source: ImageData,
  x: number,
  y: number,
): string | null {
  const px = Math.floor(x);
  const py = Math.floor(y);
  if (px < 0 || py < 0 || px >= source.width || py >= source.height) {
    return null;
  }
  const idx = (py * source.width + px) * 4;
  if (source.data[idx + 3] < 128) return null;
  return rgbToHex(source.data[idx], source.data[idx + 1], source.data[idx + 2]);
}
