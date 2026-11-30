// @vitest-environment node
// Fixture sintetis untuk test, bukan data produksi.
import { filterDeficiencyDeuter, filterDeficiencyProt, filterDeficiencyTrit, formatHex } from 'culori';
import { describe, expect, it } from 'vitest';
import type { ColorSwatch, CvdMode, SemanticCategory } from '@/types';
import { recommendPatterns, repairImage } from '@/modules/image-repair';
import { CVD_MODES, MACHADO_MATRICES, SIMULATION_CACHE_CAPACITY, simulateCvd, simulateHex } from '../simulate';

// Node tidak menyediakan ImageData; pengganti minimal ini hanya untuk test.
class TestImageData {
  readonly colorSpace: PredefinedColorSpace;
  constructor(
    readonly data: Uint8ClampedArray,
    readonly width: number,
    readonly height: number,
    settings?: ImageDataSettings,
  ) {
    this.colorSpace = settings?.colorSpace ?? 'srgb';
  }
}
globalThis.ImageData ??= TestImageData as unknown as typeof ImageData;

function image(pixels: readonly (readonly number[])[], width = pixels.length): ImageData {
  const data = new Uint8ClampedArray(pixels.flat());
  return { data, width, height: pixels.length / width, colorSpace: 'srgb' };
}
const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
function expectHexClose(actual: string, expected: string, tolerance = 1): void {
  const a = channels(actual);
  channels(expected).forEach((v, i) => expect(Math.abs(a[i] - v), `${actual} vs ${expected}`).toBeLessThanOrEqual(tolerance));
}
const toLinear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const SIMULATED: readonly CvdMode[] = ['protan', 'deutan', 'tritan', 'grayscale'];

/**
 * Nilai referensi: matriks Machado et al. (2009) severity 1,0 diterapkan pada RGB linear
 * (IEC 61966-2-1), clamp [0, 1], lalu dikodekan ke sRGB dan dibulatkan. Dihitung dengan skrip
 * terpisah dari implementasi (rumus yang sama dengan colorspace R `linear = TRUE`).
 */
const REFERENCE = {
  '#FF0000': { protan: '#6D5F00', deutan: '#A39000', tritan: '#FF000F', grayscale: '#7F7F7F' },
  '#00FF00': { protan: '#FFE500', deutan: '#EFD63A', tritan: '#00F7D9', grayscale: '#DCDCDC' },
  '#0000FF': { protan: '#0059FF', deutan: '#003DFB', tritan: '#006B96', grayscale: '#4C4C4C' },
  '#00FFFF': { protan: '#EDF2FF', deutan: '#D0DDFF', tritan: '#00FFFE', grayscale: '#E5E5E5' },
  '#FF00FF': { protan: '#007FFF', deutan: '#689BFA', tritan: '#FF4A97', grayscale: '#919191' },
  '#FFFF00': { protan: '#FFF400', deutan: '#FFFA31', tritan: '#FFEED9', grayscale: '#F7F7F7' },
} as const;

describe('matriks Machado', () => {
  it('identik dengan tabel severity 1,0 yang dipakai Culori (sumber yang sama dengan makalah)', () => {
    // Culori menerapkan matriks tanpa clamp, jadi vektor basis menghasilkan kolom matriks.
    const filters = { protan: filterDeficiencyProt(1), deutan: filterDeficiencyDeuter(1), tritan: filterDeficiencyTrit(1) };
    for (const [mode, filter] of Object.entries(filters) as [keyof typeof filters, (typeof filters)['protan']][]) {
      const m = MACHADO_MATRICES[mode];
      [
        { mode: 'rgb' as const, r: 1, g: 0, b: 0 },
        { mode: 'rgb' as const, r: 0, g: 1, b: 0 },
        { mode: 'rgb' as const, r: 0, g: 0, b: 1 },
      ].forEach((basis, col) => {
        const out = filter(basis);
        expect([out.r, out.g, out.b]).toEqual([m[col], m[3 + col], m[6 + col]]);
      });
    }
  });
});

describe('simulateHex — fixture referensi', () => {
  it.each(Object.entries(REFERENCE))('%s pada protan, deutan, tritan, grayscale', (hex, expected) => {
    for (const [mode, value] of Object.entries(expected)) expectHexClose(simulateHex(hex, mode as CvdMode), value);
  });

  it('memakai RGB linear, bukan RGB gamma (protan #FF0000)', () => {
    const linear = simulateHex('#FF0000', 'protan');
    expectHexClose(linear, '#6D5F00');
    // Matriks pada RGB gamma (perilaku Culori) memberi #271D00; jauh berbeda dan tidak boleh diterima.
    const gamma = formatHex(filterDeficiencyProt(1)({ mode: 'rgb', r: 1, g: 0, b: 0 })).toUpperCase();
    expect(gamma).toBe('#271D00');
    expect(Math.max(...channels(linear).map((v, i) => Math.abs(v - channels(gamma)[i])))).toBeGreaterThan(40);
  });

  it('warna netral tetap netral di semua mode', () => {
    for (const hex of ['#000000', '#FFFFFF', '#808080', '#404040', '#C0C0C0']) {
      for (const mode of SIMULATED) {
        const out = simulateHex(hex, mode);
        expectHexClose(out, hex);
        const [r, g, b] = channels(out);
        expect(Math.max(r, g, b) - Math.min(r, g, b)).toBeLessThanOrEqual(1);
      }
    }
  });

  it('grayscale: tiga kanal sama dan luminans relatif dipertahankan', () => {
    const samples = ['#FF0000', '#00FF00', '#0000FF', '#CD4949', '#45934F', '#E4C34D', '#1A237E', '#7F7F7F'];
    for (const hex of samples) {
      const out = simulateHex(hex, 'grayscale');
      const [r, g, b] = channels(out);
      expect(r).toBe(g);
      expect(g).toBe(b);
      // Pembulatan 8-bit menggeser luminans < 0,005.
      expect(Math.abs(luminance(out) - luminance(hex))).toBeLessThan(0.005);
    }
    // Urutan kecerahan mengikuti luminans: hijau > merah > biru.
    const level = (hex: string) => channels(simulateHex(hex, 'grayscale'))[0];
    expect(level('#00FF00')).toBeGreaterThan(level('#FF0000'));
    expect(level('#FF0000')).toBeGreaterThan(level('#0000FF'));
  });

  it('normal menormalkan hex ke uppercase tanpa transformasi', () => {
    expect(simulateHex('#abcdef', 'normal')).toBe('#ABCDEF');
    expect(simulateHex('#abcdef', 'protan')).toBe(simulateHex('#ABCDEF', 'protan'));
  });

  it('menolak hex atau mode tidak valid', () => {
    for (const hex of ['#FFF', 'FF0000', '#GG0000', '', '#FF00000', ' #FF0000']) {
      expect(() => simulateHex(hex, 'protan')).toThrow(RangeError);
    }
    for (const mode of ['achromat', '', 'Protan'] as unknown as CvdMode[]) {
      expect(() => simulateHex('#FF0000', mode)).toThrow(RangeError);
    }
  });
});

describe('simulateCvd', () => {
  const ALPHAS = [0, 1, 127, 128, 255];

  it('normal: isi identik, objek dan buffer baru', () => {
    const source = image([[10, 20, 30, 255], [200, 100, 50, 128], [1, 2, 3, 0]]);
    const out = simulateCvd(source, 'normal');
    expect(out).not.toBe(source);
    expect(out.data).not.toBe(source.data);
    expect(out.data.buffer).not.toBe(source.data.buffer);
    expect(Array.from(out.data)).toEqual(Array.from(source.data));
  });

  it('alpha, dimensi, panjang buffer, dan colorSpace dipertahankan di semua mode', () => {
    const pixels = ALPHAS.flatMap((a) => [[255, 0, 0, a], [0, 128, 255, a]]);
    const source = image(pixels, 5);
    for (const mode of CVD_MODES) {
      const out = simulateCvd(source, mode);
      expect([out.width, out.height, out.data.length, out.colorSpace]).toEqual([5, 2, source.data.length, 'srgb']);
      pixels.forEach(([, , , a], i) => expect(out.data[i * 4 + 3]).toBe(a));
    }
  });

  it('setiap piksel identik dengan simulateHex dari warna yang sama', () => {
    for (const hex of [...Object.keys(REFERENCE), '#CD4949', '#45934F', '#808080']) {
      const [r, g, b] = channels(hex);
      const source = image(Array.from({ length: 12 }, () => [r, g, b, 255]), 4);
      for (const mode of CVD_MODES) {
        const expected = channels(simulateHex(hex, mode));
        const out = simulateCvd(source, mode);
        for (let p = 0; p < out.data.length; p += 4) expect(Array.from(out.data.subarray(p, p + 3))).toEqual(expected);
      }
    }
  });

  it('tidak mengubah sumber setelah seluruh mode dijalankan', () => {
    const source = image(Object.keys(REFERENCE).map((hex) => [...channels(hex), 200]), 3);
    const before = new Uint8ClampedArray(source.data);
    for (const mode of CVD_MODES) simulateCvd(source, mode);
    expect(source.data).toEqual(before);
    expect([source.width, source.height]).toEqual([3, 2]);
  });

  it('deterministik, juga setelah cache penuh dan mulai membuang entri', () => {
    // 2 × 100.000 warna unik (> kapasitas cache): putaran kedua memakai warna yang sudah dibuang dari cache.
    const unique = 100_000;
    expect(unique).toBeGreaterThan(SIMULATION_CACHE_CAPACITY);
    const colorOf = (i: number) => ((i % unique) * 167) % 0x1000000;
    const data = new Uint8ClampedArray(unique * 2 * 4);
    for (let i = 0; i < unique * 2; i++) data.set([colorOf(i) >> 16, (colorOf(i) >> 8) & 255, colorOf(i) & 255, 255], i * 4);
    const source: ImageData = { data, width: 500, height: 400, colorSpace: 'srgb' };
    for (const mode of ['protan', 'tritan', 'grayscale'] as const) {
      const first = simulateCvd(source, mode).data;
      const second = simulateCvd(source, mode).data;
      // Jalur tanpa cache (simulateHex), dihitung sekali per warna unik.
      const expected = Array.from({ length: unique }, (_, i) =>
        parseInt(simulateHex(`#${colorOf(i).toString(16).padStart(6, '0')}`, mode).slice(1), 16),
      );
      let mismatches = 0;
      for (let i = 0; i < unique * 2; i++) {
        const p = i * 4;
        const e = expected[i % unique];
        if (first[p] !== e >> 16 || first[p + 1] !== ((e >> 8) & 255) || first[p + 2] !== (e & 255)) mismatches++;
        for (let c = 0; c < 4; c++) if (second[p + c] !== first[p + c]) mismatches++;
      }
      expect(mismatches, `mode ${mode}`).toBe(0);
    }
  });

  it('menolak input tidak valid dengan RangeError', () => {
    const valid = image([[0, 0, 0, 255]]);
    expect(() => simulateCvd(valid, 'achromat' as unknown as CvdMode)).toThrow(RangeError);
    const bad = (overrides: Partial<ImageData>): ImageData => ({ ...valid, ...overrides });
    expect(() => simulateCvd(bad({ data: new Uint8ClampedArray(8) }), 'protan')).toThrow(RangeError);
    for (const width of [0, -1, 1.5, Number.NaN]) {
      expect(() => simulateCvd(bad({ width }), 'protan')).toThrow(RangeError);
    }
    expect(() => simulateCvd(bad({ height: 0, data: new Uint8ClampedArray(0) }), 'protan')).toThrow(RangeError);
    expect(() => simulateCvd(bad({ colorSpace: 'display-p3' }), 'protan')).toThrow(/display-p3/);
    expect(() => simulateCvd(bad({ colorSpace: 'display-p3' }), 'normal')).toThrow(RangeError);
  });
});

// PRD-01 §7 v1.1: fungsi simulasi yang sama dipakai untuk gambar sumber dan gambar repair, empat mode uji.
// Gambar "repair" di sini sintetis (sumber + garis pola), bukan keluaran repairImage Modul 3: bagi simulateCvd
// keduanya sama-sama ImageData sRGB berdimensi sama, dan test ini tidak menambah ketergantungan ke modul lain.
describe('simulateCvd — gambar sumber dan gambar repair (PRD-01 §7 v1.1)', () => {
  const WIDTH = 24;
  const HEIGHT = 16;
  const isPattern = (x: number, y: number) => y >= 4 && y < 12 && (x + y) % 4 === 0;
  const pixelOf = (x: number, y: number): number[] => {
    if (x === 0 && y === 0) return [255, 255, 255, 0]; // transparan penuh
    if (x === WIDTH - 1 && y === 0) return [255, 255, 255, 128]; // semi-transparan
    if (y < 4 || y >= 12) return [255, 255, 255, 255]; // latar
    return x < WIDTH / 2 ? [...channels('#D95F02'), 255] : [...channels('#1B9E77'), 255];
  };
  // Pola hitam pada kategori kiri, putih pada kategori kanan: netral, jadi tetap berbeda dari kategorinya di semua mode.
  const patternOf = (x: number): number[] => (x < WIDTH / 2 ? [0, 0, 0, 255] : [255, 255, 255, 255]);
  const build = (pixel: (x: number, y: number) => number[]) =>
    image(Array.from({ length: WIDTH * HEIGHT }, (_, i) => pixel(i % WIDTH, Math.floor(i / WIDTH))), WIDTH);
  const source = () => build(pixelOf);
  const repair = () => build((x, y) => (isPattern(x, y) ? patternOf(x) : pixelOf(x, y)));

  it('keempat mode uji: dimensi, alpha, dan colorSpace tetap pada sumber maupun repair', () => {
    for (const input of [source(), repair()]) {
      for (const mode of SIMULATED) {
        const out = simulateCvd(input, mode);
        expect(out.data).not.toBe(input.data);
        expect([out.width, out.height, out.data.length, out.colorSpace]).toEqual([WIDTH, HEIGHT, input.data.length, 'srgb']);
        for (let p = 3; p < out.data.length; p += 4) expect(out.data[p]).toBe(input.data[p]);
      }
    }
  });

  it('sumber dan repair tidak termutasi setelah delapan simulasi before/after', () => {
    const before = source();
    const after = repair();
    const beforeCopy = new Uint8ClampedArray(before.data);
    const afterCopy = new Uint8ClampedArray(after.data);
    for (const mode of SIMULATED) {
      simulateCvd(before, mode);
      simulateCvd(after, mode);
    }
    expect(before.data).toEqual(beforeCopy);
    expect(after.data).toEqual(afterCopy);
  });

  it('per mode, simulasi repair berbeda dari simulasi sumber tepat pada piksel pola', () => {
    const before = source();
    const after = repair();
    for (const mode of SIMULATED) {
      const simBefore = simulateCvd(before, mode).data;
      const simAfter = simulateCvd(after, mode).data;
      for (let i = 0; i < WIDTH * HEIGHT; i++) {
        const p = i * 4;
        const differs = [0, 1, 2].some((c) => simBefore[p + c] !== simAfter[p + c]);
        expect(differs, `mode ${mode}, piksel (${i % WIDTH}, ${Math.floor(i / WIDTH)})`).toBe(
          isPattern(i % WIDTH, Math.floor(i / WIDTH)),
        );
      }
    }
  });
});

// Integrasi terarah: input berasal dari repairImage asli Modul 3 (API publik, tidak diubah), dipanggil seperti di
// picker.test.ts. Membuktikan simulateCvd menerima keluaran repair yang sebenarnya untuk keempat mode uji.
describe('simulateCvd — keluaran repairImage asli (Modul 3)', () => {
  it('keempat mode berjalan pada hasil repair: dimensi, alpha, colorSpace tetap, buffer baru, repair tidak termutasi', () => {
    // 80×50: latar putih, blok kategori 30×30 #D95F02 dan #1B9E77, satu piksel transparan dan satu semi-transparan.
    const WIDTH = 80;
    const HEIGHT = 50;
    const pixelOf = (x: number, y: number): number[] => {
      if (x === 0 && y === 0) return [255, 255, 255, 0];
      if (x === WIDTH - 1 && y === 0) return [255, 255, 255, 128];
      if (y >= 10 && y < 40 && x >= 10 && x < 40) return [...channels('#D95F02'), 255];
      if (y >= 10 && y < 40 && x >= 45 && x < 75) return [...channels('#1B9E77'), 255];
      return [255, 255, 255, 255];
    };
    const source = image(Array.from({ length: WIDTH * HEIGHT }, (_, i) => pixelOf(i % WIDTH, Math.floor(i / WIDTH))), WIDTH);
    const swatches: ColorSwatch[] = [
      { id: 'bg', hex: '#FFFFFF' },
      { id: 'c1', hex: '#D95F02' },
      { id: 'c2', hex: '#1B9E77' },
    ];
    const categories: SemanticCategory[] = [
      { colorId: 'bg', label: 'Latar', included: false, order: null },
      { colorId: 'c1', label: 'Kategori A', included: true, order: null },
      { colorId: 'c2', label: 'Kategori B', included: true, order: null },
    ];
    const { configs } = recommendPatterns(categories, swatches, 'categorical');
    const result = repairImage(source, swatches, categories, 'categorical', configs);
    const repaired = result.image;

    // Bukti repair benar-benar diterapkan (repairImage mengembalikan salinan tanpa perubahan bila konfigurasi ditolak).
    expect([...result.appliedColorIds].sort()).toEqual(['c1', 'c2']);
    const changed = (a: Uint8ClampedArray, b: Uint8ClampedArray) => {
      let n = 0;
      for (let p = 0; p < a.length; p += 4) if (a[p] !== b[p] || a[p + 1] !== b[p + 1] || a[p + 2] !== b[p + 2]) n++;
      return n;
    };
    expect(changed(repaired.data, source.data)).toBeGreaterThan(0);

    const repairedCopy = new Uint8ClampedArray(repaired.data);
    for (const mode of SIMULATED) {
      const out = simulateCvd(repaired, mode);
      expect(out.data, `mode ${mode}`).not.toBe(repaired.data);
      expect([out.width, out.height, out.data.length]).toEqual([WIDTH, HEIGHT, repaired.data.length]);
      expect(out.colorSpace).toBe(repaired.colorSpace);
      for (let p = 3; p < out.data.length; p += 4) expect(out.data[p]).toBe(repaired.data[p]);
      // Pola hasil repair tetap terlihat setelah simulasi: before/after berbeda pada mode yang sama.
      expect(changed(out.data, simulateCvd(source, mode).data), `mode ${mode}`).toBeGreaterThan(0);
    }
    expect(repaired.data).toEqual(repairedCopy);
  });
});
