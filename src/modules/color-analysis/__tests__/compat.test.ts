// @vitest-environment node
// Lapisan kompatibilitas Modul 4: signature adapter sementara, perilaku mengikuti fungsi inti. Fixture sintetis.
import { differenceEuclidean } from 'culori';
import { describe, expect, it } from 'vitest';
import {
  CONFLICT_MODES,
  DEFAULT_MAX_COLORS,
  analyzeColors,
  decodeImage,
  decodeImageFile,
  extractColors,
  extractColorsFromImage,
  pickColor,
  pickColorFromImage,
} from '..';
import { CONFLICT_MODES as CONFLICT_MODES_INTERNAL } from '../conflicts';

const distance = differenceEuclidean('oklab');
const toRgb = ([r, g, b]: readonly number[]) => ({ mode: 'rgb' as const, r: r / 255, g: g / 255, b: b / 255 });

// Warna grid {0, 128, 255}³ yang saling berjarak OKLab > 0,10 (lebih dari DEFAULT_MAX_COLORS warna).
// Strip ke-i selebar i + 1 px, jadi luas tiap warna berbeda dan urutan hasil deterministik.
const GRID = [0, 128, 255]
  .flatMap((r) => [0, 128, 255].flatMap((g) => [0, 128, 255].map((b) => [r, g, b] as const)))
  .filter((c, i, all) => all.slice(0, i).every((p) => distance(toRgb(p), toRgb(c)) > 0.1));
function stripes(): ImageData {
  const ends = GRID.map((_, i) => ((i + 1) * (i + 2)) / 2);
  const width = ends[ends.length - 1];
  const height = 4;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) data.set([...GRID[ends.findIndex((end) => x < end)], 255], (y * width + x) * 4);
  }
  return { data, width, height, colorSpace: 'srgb' };
}

// 2×2: (0,0) opak, (1,0) alpha 127, (0,1) alpha 128, (1,1) opak.
function picker(): ImageData {
  const data = new Uint8ClampedArray([10, 20, 30, 255, 40, 50, 60, 127, 70, 80, 90, 128, 1, 2, 3, 255]);
  return { data, width: 2, height: 2, colorSpace: 'srgb' };
}

describe('decodeImageFile', () => {
  it('alias langsung dari decodeImage', () => {
    expect(decodeImageFile).toBe(decodeImage);
  });
});

describe('extractColorsFromImage', () => {
  it('tanpa maxColors memakai default fungsi inti (DEFAULT_MAX_COLORS = 12), bukan 8', () => {
    const source = stripes();
    expect(GRID.length).toBeGreaterThan(DEFAULT_MAX_COLORS);
    const result = extractColorsFromImage(source);
    expect(DEFAULT_MAX_COLORS).toBe(12);
    expect(result).toHaveLength(DEFAULT_MAX_COLORS);
    expect(result).toEqual(extractColors(source));
  });

  it('maxColors eksplisit diteruskan apa adanya', () => {
    const source = stripes();
    for (const maxColors of [1, 5, 8, 100]) {
      expect(extractColorsFromImage(source, maxColors)).toEqual(extractColors(source, { maxColors }));
    }
    expect(extractColorsFromImage(source, 8)).toHaveLength(8);
    expect(extractColorsFromImage(source, 100)).toHaveLength(GRID.length);
  });

  it('maxColors tidak valid ditolak sama seperti fungsi inti', () => {
    for (const maxColors of [0, -1, 2.5, Number.NaN]) {
      expect(() => extractColorsFromImage(stripes(), maxColors)).toThrow(RangeError);
    }
  });
});

describe('pickColorFromImage', () => {
  it('koordinat valid menghasilkan hex yang sama dengan pickColor', () => {
    const source = picker();
    expect(pickColorFromImage(source, 0, 0)).toBe('#0A141E');
    expect(pickColorFromImage(source, 1, 1)).toBe(pickColor(source, 1, 1));
  });

  it('koordinat desimal dibulatkan ke bawah', () => {
    const source = picker();
    expect(pickColorFromImage(source, 1.7, 1.2)).toBe(pickColor(source, 1, 1));
    expect(pickColorFromImage(source, 0.99, 0)).toBe(pickColor(source, 0, 0));
  });

  it('alpha 127 (transparan) menghasilkan null; alpha 128 mengembalikan hex', () => {
    const source = picker();
    expect(pickColorFromImage(source, 1, 0)).toBeNull();
    expect(pickColorFromImage(source, 0, 1)).toBe('#46505A');
  });

  it('di luar batas, NaN, dan Infinity menghasilkan null', () => {
    const source = picker();
    for (const [x, y] of [[-0.5, 0], [-1, 0], [2, 0], [0, 2], [Number.NaN, 0], [0, Number.NaN], [Number.POSITIVE_INFINITY, 0]]) {
      expect(pickColorFromImage(source, x, y), `(${x}, ${y})`).toBeNull();
    }
  });

  it('ImageData tidak valid atau non-sRGB (RangeError di pickColor) menghasilkan null', () => {
    expect(pickColorFromImage({ ...picker(), colorSpace: 'display-p3' }, 0, 0)).toBeNull();
    expect(pickColorFromImage({ ...picker(), data: new Uint8ClampedArray(4) }, 0, 0)).toBeNull();
  });

  it('error selain RangeError tidak ditelan', () => {
    expect(() => pickColorFromImage(null as unknown as ImageData, 0, 0)).toThrow(TypeError);
  });
});

describe('CONFLICT_MODES', () => {
  it('tersedia lewat API publik dan sama dengan konstanta yang dipakai analyzeColors', () => {
    expect(CONFLICT_MODES).toBe(CONFLICT_MODES_INTERNAL);
    expect(CONFLICT_MODES).toEqual(['protan', 'deutan', 'tritan']);
    // Hex identik pasti berkonflik di setiap mode yang dianalisis.
    const { conflicts } = analyzeColors([{ id: 'a', hex: '#123456' }, { id: 'b', hex: '#123456' }], 1);
    expect(conflicts.map((c) => c.mode)).toEqual([...CONFLICT_MODES]);
  });
});
