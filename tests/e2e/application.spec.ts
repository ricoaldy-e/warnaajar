import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { analyze, assertRepair, canvasPixels, capture, control, fixture, goToResults, palette, providerState, repair, upload } from './helpers';

test.beforeEach(async ({ page }) => {
  await control({ reset: true });
  await page.goto('/');
});

test.afterEach(async () => { await control({ release: true, hold: null }); });

test('dua kategori: satu analyze, nol verification dan PNG normal', async ({ page }, info) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
  page.on('requestfailed', (request) => errors.push(request.url()));
  page.on('response', (response) => { if (response.status() >= 400) errors.push(`${response.status()} ${response.url()}`); });
  const requests: string[] = [];
  page.on('request', (request) => { if (/\/api\/(analyze|verify)$/.test(request.url())) requests.push(request.url()); });
  await capture(page, info, 'landing-desktop.png');
  await upload(page);
  await capture(page, info, 'analysis-desktop.png');
  await analyze(page);
  await page.getByRole('textbox', { name: `Nama kategori untuk warna ${palette[0]}` }).fill('Apel lokal');
  await capture(page, info, 'mapping-desktop.png');
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  const before = await canvasPixels(page, 'Gambar asli sebelum perbaikan, mode Normal');
  const initial = await canvasPixels(page, 'Gambar sesudah perbaikan, mode Normal');
  assertRepair(before, initial, 2);
  await page.getByRole('group', { name: 'Jenis pola untuk Apel lokal' }).getByRole('button', { name: 'Silang', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeEnabled();
  const result = await canvasPixels(page, 'Gambar sesudah perbaikan, mode Normal');
  expect(result).not.toEqual(initial);
  assertRepair(before, result, 2);
  for (const name of ['Protan', 'Deutan', 'Tritan', 'Hitam-putih']) {
    await page.getByRole('group', { name: 'Mode simulasi perbandingan (sama untuk kedua gambar)' }).getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('img', { name: `Gambar sesudah perbaikan, mode ${name}`, exact: true })).toBeVisible();
  }
  await capture(page, info, 'comparison-desktop.png');
  await goToResults(page);
  expect(requests).toHaveLength(1);
  expect(requests[0]).toContain('/api/analyze');
  const { calls } = await providerState();
  expect(calls.map((call) => call.operation)).toEqual(['analyze']);
  await expect(page.getByRole('button', { name: 'Siapkan soal', exact: true })).toHaveCount(0);
  await capture(page, info, 'report-desktop.png');
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh PNG', exact: true }).click();
  const download = await downloadEvent;
  const path = info.outputPath(download.suggestedFilename()); await download.saveAs(path);
  const png = await readFile(path);
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  const downloaded = await page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const canvas = document.createElement('canvas'); canvas.width = bitmap.width; canvas.height = bitmap.height;
    const ctx = canvas.getContext('2d')!; ctx.drawImage(bitmap, 0, 0); bitmap.close();
    return { width: canvas.width, height: canvas.height, pixels: Array.from(ctx.getImageData(0, 0, canvas.width, canvas.height).data) };
  }, png.toString('base64'));
  expect(downloaded.width).toBe(800); expect(downloaded.height).toBe(500); expect(downloaded.pixels).toEqual(result);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, info, 'report-mobile.png');
  expect(errors).toEqual([]);
});

test('empat kategori: legenda dan area berpola, duplicate ditolak, reset dari sumber', async ({ page }, info) => {
  await repair(page, 4);
  const source = await canvasPixels(page, 'Gambar asli sebelum perbaikan, mode Normal');
  const initial = await canvasPixels(page, 'Gambar sesudah perbaikan, mode Normal');
  assertRepair(source, initial, 4);
  await page.getByRole('group', { name: 'Jenis pola untuk Apel', exact: true }).getByRole('button', { name: 'Titik-titik', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeDisabled();
  await expect(page.getByText(/sama|berbeda|duplikat/i).last()).toBeVisible();
  await page.getByRole('button', { name: 'Reset', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeEnabled();
  expect(await canvasPixels(page, 'Gambar sesudah perbaikan, mode Normal')).toEqual(initial);
  await capture(page, info, 'four-categories.png');
});

test('lima kategori dan multi visual memblokir repair tanpa memotong hasil', async ({ page }) => {
  await upload(page, 5); await analyze(page);
  await expect(page.getByText('5 kategori dipilih, maksimal 4.', { exact: false })).toBeVisible();
  await expect(page.getByText(/\d+\/4 kategori dipilih/)).toHaveCount(0);
  await expect(page.getByRole('switch', { checked: true })).toHaveCount(5);
  await expect(page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Tahap 3:/ })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Gambar ini berisi beberapa grafik yang berdiri sendiri.' }).check();
  await expect(page.getByText('Hanya 1 visual per gambar.', { exact: false })).toBeVisible();
  expect((await providerState()).calls).toHaveLength(1);
  await page.getByRole('button', { name: /Tahap 1:/ }).click();
  await page.locator('input[type=file]').setInputFiles(await fixture(page, 2));
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await analyze(page);
  await page.getByRole('checkbox', { name: 'Gambar ini berisi beberapa grafik yang berdiri sendiri.' }).check();
  await expect(page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' })).toBeDisabled();
  await page.getByRole('checkbox', { name: 'Gambar ini berisi beberapa grafik yang berdiri sendiri.' }).uncheck();
  await expect(page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' })).toBeEnabled();
});

test('ordinal: satu keluarga pola dan kerapatan bertingkat; unduh tanpa evaluasi', async ({ page }, info) => {
  await control({ ordinal: true }); await repair(page, 4, true);
  const ranges = page.locator('input[type=range][id^=spacing]');
  const values = await ranges.evaluateAll((elements) => elements.map((element) => Number((element as HTMLInputElement).value)));
  expect(values).toHaveLength(4); expect(new Set(values).size).toBe(4);
  const orderedSpacing: number[] = [];
  for (const label of ['Rendah', 'Sedang', 'Tinggi', 'Sangat tinggi']) {
    orderedSpacing.push(Number(await page.getByRole('group', { name: `Jenis pola untuk ${label}`, exact: true }).locator('..').getByRole('slider').inputValue()));
  }
  for (let i = 1; i < orderedSpacing.length; i++) expect(orderedSpacing[i]).toBeLessThan(orderedSpacing[i - 1]);
  await page.getByRole('group', { name: 'Jenis pola untuk Rendah', exact: true }).getByRole('button', { name: /Horizontal/ }).click();
  await expect(page.getByRole('button', { name: /Horizontal/, pressed: true })).toHaveCount(4);
  const groups = page.getByRole('group', { name: /Jenis pola untuk/ });
  expect(await groups.locator('button').evaluateAll((buttons) => buttons.every((button) => button.scrollWidth <= button.clientWidth))).toBe(true);
  await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeEnabled();
  await capture(page, info, 'ordinal.png');
  await goToResults(page);
  const download = page.waitForEvent('download'); await page.getByRole('button', { name: 'Unduh PNG', exact: true }).click();
  expect(await (await download).failure()).toBeNull();
  expect((await providerState()).calls).toHaveLength(1);
});

test('picker: koordinat terskala dan hitung ulang warna; invalidasi mapping', async ({ page }) => {
  await upload(page); await analyze(page);
  await page.getByRole('button', { name: /Tahap 2:/ }).click();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole('button', { name: 'Ambil warna', exact: true }).click();
  const canvas = page.locator('canvas').first(); const box = await canvas.boundingBox();
  if (!box) throw new Error('Canvas missing');
  await canvas.click({ position: { x: box.width * 742 / 800, y: box.height * 102 / 500 } });
  await expect(page.locator('button[aria-label="Hapus warna #00FFFF"]')).toHaveCount(1);
  await expect(page.getByRole('button', { name: 'Analisis dengan AI', exact: true })).toBeVisible();
  await expect(page.getByText('Hasil AI', { exact: true })).toHaveCount(0);
});

test('format, byte berlebih, dimensi dan PNG rusak ditolak tanpa request AI', async ({ page }) => {
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  for (const file of [
    { name: 'bad.txt', mimeType: 'text/plain', buffer: Buffer.from('invalid') },
    { name: 'broken.png', mimeType: 'image/png', buffer: Buffer.from('invalid') },
    { name: 'large.png', mimeType: 'image/png', buffer: Buffer.alloc(5 * 1024 * 1024 + 1) },
  ]) {
    await page.locator('input[type=file]').setInputFiles(file);
    await expect(page.getByRole('main').getByRole('alert')).toBeVisible();
    await expect(page.getByRole('button', { name: /Tahap 2:/ })).toBeDisabled();
  }
  const huge = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 4097; c.height = 1; return c.toDataURL().split(',')[1]; });
  await page.locator('input[type=file]').setInputFiles({ name: 'wide.png', mimeType: 'image/png', buffer: Buffer.from(huge, 'base64') });
  await expect(page.getByRole('main').getByRole('alert')).toContainText(/4096/);
  expect((await providerState()).calls).toHaveLength(0);
});

test('ganti sumber saat analyze berjalan mengabaikan respons lama', async ({ page }, info) => {
  await control({ hold: 'analyze' }); await upload(page);
  await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
  await expect.poll(async () => (await providerState()).held).toBe(1);
  await expect(page.getByRole('button', { name: 'Menganalisis…', exact: true })).toBeDisabled();
  await capture(page, info, 'loading-desktop.png');
  await page.getByRole('button', { name: /Tahap 1:/ }).click();
  await page.locator('input[type=file]').setInputFiles(await fixture(page, 4));
  await expect(page.locator('main')).toContainText('chart-4.png');
  await control({ release: true, hold: null });
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await expect(page.getByText('Hasil AI', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Analisis dengan AI', exact: true })).toBeEnabled();
});

test('edit pola dari hasil membatalkan repair lama dan menampilkan hasil terbaru', async ({ page }) => {
  await repair(page); const initial = await canvasPixels(page, 'Gambar sesudah perbaikan, mode Normal');
  await goToResults(page); await page.getByRole('button', { name: 'Kembali Edit Pola' }).click();
  await page.getByRole('group', { name: 'Jenis pola untuk Apel', exact: true }).getByRole('button', { name: 'Silang', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeEnabled();
  await goToResults(page);
  expect(await canvasPixels(page, 'Gambar sesudah perbaikan, mode Normal')).not.toEqual(initial);
  expect((await providerState()).calls).toHaveLength(1);
});

test('mobile: alur hingga download, perbandingan keyboard, tanpa overflow', async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await capture(page, info, 'landing-mobile.png');
  await repair(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, info, 'editor-mobile.png');
  await page.getByRole('button', { name: 'Geser', exact: true }).click();
  const slider = page.getByRole('slider', { name: 'Geser perbandingan sebelum dan sesudah' });
  await slider.focus(); await slider.press('ArrowRight'); await expect(slider).toHaveValue('51');
  await goToResults(page);
  await expect(page.getByRole('heading', { name: 'Preview & Download', exact: true })).toBeFocused();
  expect((await providerState()).calls).toHaveLength(1);
  const download = page.waitForEvent('download'); await page.getByRole('button', { name: 'Unduh PNG', exact: true }).click();
  expect(await (await download).failure()).toBeNull();
  await capture(page, info, 'questions-mobile.png');
});
