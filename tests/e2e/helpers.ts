import { expect, type Page, type TestInfo } from '@playwright/test';
import type { ConfirmedMapping } from '@/types';

export async function capture(page: Page, info: TestInfo, name: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: info.outputPath(name), fullPage: true, animations: 'disabled' });
}

export const palette = ['#45934F', '#CD4949', '#4169E1', '#E4C34D', '#9C27B0'];
export async function control(value: Record<string, unknown>) {
  const response = await fetch('http://127.0.0.1:4319/control', { method: 'POST', body: JSON.stringify(value) });
  return response.json();
}
export interface ProviderCall {
  operation: string;
  metadata: { analysis?: { colors: { id: string; hex: string }[] }; mapping?: ConfirmedMapping; questions?: { id: string; question: string }[] };
  images: string[];
  keyLeaked: boolean;
  model: string;
  max_tokens: number;
  strict: boolean;
}
export async function providerState(): Promise<{ calls: ProviderCall[]; held: number }> {
  return (await fetch('http://127.0.0.1:4319/state')).json();
}
export async function fixture(page: Page, count = 2, ordinal = false) {
  const data = await page.evaluate(({ colors, count, ordinal }) => {
    const canvas = document.createElement('canvas');
    canvas.width = 800; canvas.height = 500;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, 800, 500);
    ctx.fillStyle = '#222222'; ctx.font = '24px sans-serif'; ctx.fillText(ordinal ? 'Tingkat kepadatan — fixture QA' : 'Hasil panen — fixture QA', 60, 50);
    ctx.fillRect(60, 350, 680, 3);
    for (let i = 0; i < count; i++) {
      ctx.fillStyle = colors[i]; ctx.fillRect(80 + i * 120, 150, 72, 200);
      ctx.fillRect(80 + i * 120, 400, 48, 48);
      ctx.fillStyle = '#222222'; ctx.fillText(String.fromCharCode(65 + i), 100 + i * 120, 380);
      ctx.fillText('10', 98 + i * 120, 210);
      ctx.font = '14px sans-serif'; ctx.fillText((ordinal ? ['Rendah', 'Sedang', 'Tinggi', 'Sangat tinggi', 'Ekstrem'] : ['Apel', 'Jeruk', 'Anggur', 'Pisang', 'Manggis'])[i], 80 + i * 120, 475);
    }
    ctx.fillStyle = '#00FFFF'; ctx.fillRect(740, 100, 4, 4); // below automatic extraction share
    return canvas.toDataURL('image/png').split(',')[1];
  }, { colors: palette, count, ordinal });
  return { name: `chart-${count}.png`, mimeType: 'image/png', buffer: Buffer.from(data, 'base64') };
}
export async function upload(page: Page, count = 2, ordinal = false) {
  const file = await fixture(page, count, ordinal);
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.getByRole('heading', { name: 'Pilih Gambar', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  for (const hex of palette.slice(0, count)) await expect(page.locator(`button[aria-label="Hapus warna ${hex}"]`)).toHaveCount(1);
  return file;
}
export async function analyze(page: Page) {
  await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
  await expect(page.getByText('Hasil AI', { exact: true })).toBeVisible();
}
export async function repair(page: Page, count = 2, ordinal = false) {
  await upload(page, count, ordinal); await analyze(page);
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  await expect(page.getByRole('img', { name: 'Gambar sesudah perbaikan, mode Normal' })).toBeVisible();
}
export async function goToResults(page: Page) {
  await page.getByRole('button', { name: 'Lanjut: Preview & Download' }).click();
  await expect(page.getByRole('button', { name: 'Unduh PNG', exact: true })).toBeEnabled();
}
export async function prepare(page: Page) {
  await page.getByRole('button', { name: 'Siapkan soal', exact: true }).click();
  await expect(page.getByRole('textbox', { name: 'Kunci jawaban pertanyaan 1', exact: true })).toHaveValue('A');
  await expect(page.getByRole('textbox', { name: 'Kunci jawaban pertanyaan 2', exact: true })).toHaveValue('B');
}
export async function canvasPixels(page: Page, name: string) {
  return page.getByRole('img', { name, exact: true }).evaluate((element) => {
    const canvas = element as HTMLCanvasElement;
    return Array.from(canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height).data);
  });
}
export function assertRepair(source: number[], result: number[], count: number) {
  let outside = 0, alphaChanged = 0;
  const bars = new Array<number>(count).fill(0), legends = new Array<number>(count).fill(0);
  for (let p = 0; p < source.length; p += 4) {
    if (result[p + 3] !== source[p + 3]) alphaChanged++;
    if (source.slice(p, p + 4).every((value, i) => value === result[p + i])) continue;
    if (source[p] === 34 && source[p + 1] === 34 && source[p + 2] === 34) throw new Error('Text/axis pixel changed');
    const x = (p / 4) % 800, y = Math.floor(p / 4 / 800);
    let matched = false;
    for (let i = 0; i < count; i++) {
      if (x >= 80 + i * 120 && x < 152 + i * 120 && y >= 150 && y < 350) { bars[i]++; matched = true; }
      if (x >= 80 + i * 120 && x < 128 + i * 120 && y >= 400 && y < 448) { legends[i]++; matched = true; }
    }
    if (!matched) outside++;
  }
  expect(outside).toBe(0);
  expect(alphaChanged).toBe(0);
  bars.forEach((changed) => expect(changed).toBeGreaterThan(100));
  legends.forEach((changed) => expect(changed).toBeGreaterThan(30));
}
