import { expect, test } from '@playwright/test';
import { readFile, writeFile } from 'node:fs/promises';
import { analyze, capture, control, fixture, palette, providerState, upload } from './helpers';

const examples = [
  { title: 'Diagram Batang 3 Kategori', labels: ['Hutan', 'Permukiman', 'Pertanian'], palette: ['#45934F', '#CD4949', '#4169E1'], count: 3, ordinal: false },
  { title: 'Peta Tematik 4 Tingkat', labels: ['Rendah', 'Sedang', 'Tinggi', 'Sangat Tinggi'], palette: ['#D9F0A3', '#78C679', '#31A354', '#006837'], count: 4, ordinal: true, visualType: 'map' },
  { title: 'Grafik 4 Kategori · Dua Bulan', labels: ['Apel', 'Jeruk', 'Anggur', 'Pisang'], palette: ['#45934F', '#CD4949', '#4169E1', '#E4C34D'], count: 4, ordinal: false },
];

for (const width of [1280, 390]) test(`minor UI: semua kandidat terbuka dan tanpa counter ${width}`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: width === 1280 ? 720 : 844 });
  await control({ reset: true });
  await page.goto('/');
  await upload(page, 5);
  const candidates = page.getByRole('heading', { name: /Semua kandidat warna \(/ }).locator('..');
  const swatches = candidates.getByRole('listitem');
  const initialCount = await swatches.count();
  expect(initialCount).toBeGreaterThanOrEqual(5);
  await expect(candidates.getByRole('heading')).toHaveText(`Semua kandidat warna (${initialCount})`);
  expect(await candidates.evaluate((element) => element.closest('details'))).toBeNull();
  for (const swatch of await swatches.all()) {
    await expect(swatch).toBeVisible();
    expect(await swatch.locator('span').last().evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  }
  await expect(page.getByRole('heading', { name: 'Potensi konflik kandidat', exact: true })).toBeVisible();
  await analyze(page);
  const analysisColors = (await providerState()).calls[0].metadata.analysis!.colors;
  await expect(swatches).toHaveCount(analysisColors.length);
  for (const { hex } of analysisColors) await expect(candidates.getByText(hex, { exact: true })).toBeVisible();
  const others = page.locator('details').filter({ hasText: 'Warna lain — periksa bila diperlukan' });
  await expect(others).not.toHaveAttribute('open', '');
  await expect(page.getByRole('switch', { checked: true })).toHaveCount(5);
  await expect(page.getByText(/\d+\/4 kategori dipilih/)).toHaveCount(0);
  await expect(page.getByText('5 kategori dipilih, maksimal 4.', { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' })).toBeDisabled();
  await expect(page.getByRole('checkbox', { name: 'Gambar ini berisi beberapa grafik yang berdiri sendiri.' })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, info, 'confirmation.png');

  await page.getByRole('button', { name: 'Ambil warna', exact: true }).click();
  const canvas = page.locator('canvas').first();
  const box = await canvas.boundingBox();
  if (!box) throw new Error('Canvas missing');
  await canvas.click({ position: { x: box.width * 742 / 800, y: box.height * 102 / 500 } });
  await expect(candidates.getByText('#00FFFF', { exact: true })).toBeVisible();
  await expect(swatches).toHaveCount(initialCount + 1);
  await expect(candidates.getByRole('heading')).toHaveText(`Semua kandidat warna (${initialCount + 1})`);
  await expect(page.getByText('Hasil AI', { exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, info, 'picker.png');
  expect((await providerState()).calls.map((call) => call.operation)).toEqual(['analyze']);
});

test('satu kategori valid tetap diproses; nol kategori dan nama kosong diblokir', async ({ page }) => {
  await control({ reset: true });
  await page.goto('/');
  await upload(page, 1);
  const confirm = page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' });
  await expect(confirm).toBeDisabled();
  await expect(page.getByText('Langkah 2: nyalakan "Beri pola" pada minimal 1 warna.', { exact: true })).toBeVisible();
  await expect(page.getByText(/\d+\/4 kategori dipilih/)).toHaveCount(0);
  const toggle = page.getByRole('switch', { name: `Beri pola pada warna ${palette[0]}`, exact: true });
  await toggle.focus();
  await toggle.press('Space');
  await expect(confirm).toBeDisabled();
  await expect(page.getByText(/Isi nama kategori sesuai legenda/)).toBeVisible();
  await page.getByRole('textbox', { name: `Nama kategori untuk warna ${palette[0]}`, exact: true }).fill('Apel');
  await expect(confirm).toBeEnabled();
  await confirm.click();
  await page.getByRole('button', { name: 'Lanjut: Preview & Download' }).click();
  await expect(page.getByRole('heading', { name: 'Pola diterapkan pada 1 dari 1 kategori.' })).toBeVisible();
  expect((await providerState()).calls).toHaveLength(0);
});

for (const example of examples) test(`sample lengkap: ${example.title}`, async ({ page }, info) => {
  const requests: string[] = [];
  page.on('request', (request) => { if (/\/api\//.test(request.url())) requests.push(new URL(request.url()).pathname); });
  await control({ reset: true, ...example });
  await page.goto('/'); await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.getByRole('button', { name: new RegExp(example.title) }).click();
  await capture(page, info, '01-source.png');
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
  await expect(page.getByText('Hasil AI', { exact: true })).toBeVisible();
  await capture(page, info, '02-mapping.png');
  const toggle = page.getByRole('switch', { name: `Beri pola pada warna ${example.palette[0]}`, exact: true });
  await toggle.focus(); await page.keyboard.press('Space');
  await page.getByText(/Warna lain — periksa bila diperlukan/).click();
  await expect(toggle).not.toBeChecked();
  await expect(page.getByText('Beri Pola · Nonaktif').first()).toBeVisible();
  await toggle.focus(); await page.keyboard.press('Space'); await expect(toggle).toBeChecked();
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeEnabled();
  await expect(page.locator('main h1')).toBeFocused();
  expect(await page.locator('main h1').evaluate((e) => e.getBoundingClientRect().top)).toBeGreaterThan(0);
  await capture(page, info, '03-editor.png');
  await page.getByRole('button', { name: 'Lanjut: Preview & Download' }).click();
  await capture(page, info, '04-result.png');
  const event = page.waitForEvent('download'); await page.getByRole('button', { name: 'Unduh PNG', exact: true }).click();
  const download = await event; await download.saveAs(info.outputPath('sample-result.png'));
  expect(await download.failure()).toBeNull();
  const bytes = await readFile(info.outputPath('sample-result.png'));
  const integrity = await page.getByRole('img', { name: 'Gambar sesudah perbaikan, mode Normal', exact: true }).evaluate(async (element, base64) => {
    const output = element as HTMLCanvasElement;
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const c = document.createElement('canvas'); c.width = bitmap.width; c.height = bitmap.height;
    const g = c.getContext('2d')!; g.drawImage(bitmap, 0, 0); bitmap.close();
    const png = g.getImageData(0, 0, c.width, c.height).data;
    const actual = output.getContext('2d')!.getImageData(0, 0, output.width, output.height).data;
    const source = document.querySelector<HTMLCanvasElement>('canvas[aria-label="Gambar asli sebelum perbaikan, mode Normal"]')!;
    const original = source.getContext('2d')!.getImageData(0, 0, source.width, source.height).data;
    let mismatches = 0, changedTextPixels = 0, changed = 0;
    for (let i = 0; i < png.length; i += 4) {
      if (png[i] !== actual[i] || png[i + 1] !== actual[i + 1] || png[i + 2] !== actual[i + 2] || png[i + 3] !== actual[i + 3]) mismatches++;
      const differs = png[i] !== original[i] || png[i + 1] !== original[i + 1] || png[i + 2] !== original[i + 2];
      if (differs) changed++;
      if (differs && original[i] === 30 && original[i + 1] === 41 && original[i + 2] === 59) changedTextPixels++;
    }
    return { width: c.width, height: c.height, mismatches, changedTextPixels, changed };
  }, bytes.toString('base64'));
  expect(integrity).toMatchObject({ width: 1200, height: 800, mismatches: 0, changedTextPixels: 0 });
  expect(integrity.changed).toBeGreaterThan(0);
  await writeFile(info.outputPath('integrity.json'), JSON.stringify(integrity, null, 2));
  const network = await providerState();
  expect(network.calls.map((call) => call.operation)).toEqual(['analyze']);
  expect(requests).toEqual(['/api/analyze']);
  await writeFile(info.outputPath('network.json'), JSON.stringify({ requests, ...network }, null, 2));
  await expect(page.getByRole('button', { name: 'Siapkan soal', exact: true })).toHaveCount(0);
  await expect(page.getByText(/Uji Terbaca/)).toHaveCount(0);
});

test('jalur manual tanpa AI sampai download; query/hash tidak membuka verification', async ({ page }) => {
  await control({ reset: true }); await page.goto('/?step=uji#uji');
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.getByRole('button', { name: /Diagram Batang 3 Kategori/ }).click();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  for (let i = 0; i < 3; i++) {
    const hex = examples[0].palette[i];
    await page.getByRole('switch', { name: `Beri pola pada warna ${hex}`, exact: true }).locator('..').click();
    await page.getByRole('textbox', { name: `Nama kategori untuk warna ${hex}`, exact: true }).fill(examples[0].labels[i]);
  }
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  await page.getByRole('button', { name: 'Lanjut: Preview & Download' }).click();
  await expect(page.getByRole('heading', { name: 'Pola diterapkan pada 3 dari 3 kategori.' })).toBeVisible();
  const event = page.waitForEvent('download'); await page.getByRole('button', { name: 'Unduh PNG', exact: true }).click();
  expect(await (await event).failure()).toBeNull();
  expect((await providerState()).calls).toHaveLength(0);
  await expect(page.getByText(/Uji Terbaca|Siapkan soal|Jalankan uji/)).toHaveCount(0);
});

test('kategori informasi, label wajib, dan invalidasi draft', async ({ page }) => {
  await control({ reset: true, ...examples[0] });
  await page.goto('/'); await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.getByRole('button', { name: /Diagram Batang 3 Kategori/ }).click();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  expect(await page.getByRole('textbox', { name: /Nama kategori/ }).count()).toBeGreaterThan(3);
  await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
  await expect(page.getByText('Hasil AI', { exact: true })).toBeVisible();
  const others = page.locator('details').filter({ hasText: 'Warna lain — periksa bila diperlukan' });
  await expect(others).not.toHaveAttribute('open', '');
  await expect(page.getByRole('textbox', { name: /Nama kategori/ })).toHaveCount(3);
  const label = page.getByRole('textbox', { name: 'Nama kategori untuk warna #45934F', exact: true });
  await label.fill('');
  await expect(page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' })).toBeDisabled();
  await label.fill('Hutan');
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  await page.getByRole('button', { name: /Tahap 2:/ }).click(); await label.fill('Hutan lindung');
  await expect(page.getByRole('button', { name: /Tahap 3:/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Tahap 4:/ })).toBeDisabled();
  await expect(label).toHaveValue('Hutan lindung');
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  await expect(page.getByRole('group', { name: 'Jenis pola untuk Hutan lindung' })).toBeVisible();
});

test('guard multi-grafik bertahan, membatalkan hasil, dan reset bersama sumber', async ({ page }) => {
  await control({ reset: true, ...examples[0] }); await page.goto('/');
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.getByRole('button', { name: /Diagram Batang 3 Kategori/ }).click();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
  await expect(page.getByText('Hasil AI', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  await page.getByRole('button', { name: /Tahap 2:/ }).click();
  const multi = page.getByRole('checkbox', { name: 'Gambar ini berisi beberapa grafik yang berdiri sendiri.' });
  await multi.check();
  await expect(page.getByRole('button', { name: /Tahap 3:/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Tahap 4:/ })).toBeDisabled();
  await page.getByRole('button', { name: /Tahap 1:/ }).click();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click(); await expect(multi).toBeChecked();
  await multi.uncheck(); await expect(page.getByRole('button', { name: /Tahap 3:/ })).toBeDisabled();
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeEnabled();
  await page.getByRole('button', { name: 'Mulai Ulang', exact: true }).click();
  await page.getByRole('button', { name: /Diagram Batang 3 Kategori/ }).click();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click(); await expect(multi).not.toBeChecked();
});

test('ganti tipe kategori memerlukan konfirmasi, ordinal valid, lalu kembali categorical', async ({ page }) => {
  await control({ reset: true, ...examples[0] }); await page.goto('/');
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.getByRole('button', { name: /Diagram Batang 3 Kategori/ }).click();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
  await expect(page.getByText('Hasil AI', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  await page.getByRole('button', { name: /Tahap 2:/ }).click();
  await page.getByRole('button', { name: 'Kategori bertingkat (Berurutan)', exact: true }).click();
  await expect(page.getByRole('button', { name: /Tahap 3:/ })).toBeDisabled();
  const confirm = page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' });
  await expect(confirm).toBeDisabled();
  for (const [i, hex] of examples[0].palette.entries()) await page.getByRole('spinbutton', { name: `Urutan tingkat untuk warna ${hex}`, exact: true }).fill(String(i + 1));
  await confirm.click();
  const active = await page.getByRole('group', { name: /Jenis pola untuk/ }).locator('button[aria-pressed=true]').allTextContents();
  expect(new Set(active).size).toBe(1);
  await page.getByRole('button', { name: /Tahap 2:/ }).click();
  await page.getByRole('button', { name: 'Kategori tanpa tingkatan (Tidak Berurutan)', exact: true }).click();
  await confirm.click();
  expect(new Set(await page.getByRole('group', { name: /Jenis pola untuk/ }).locator('button[aria-pressed=true]').allTextContents()).size).toBe(3);
});

test('kategori hitam dan putih sah, excluded kosong, JPEG dan error AI tetap bisa manual', async ({ page }) => {
  await control({ reset: true, palette: ['#000000', '#FFFFFF'], labels: ['Kelompok A', 'Kelompok B'], failAnalyze: true });
  await page.goto('/'); await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  const data = await page.evaluate(() => {
    const c = document.createElement('canvas'); c.width = 800; c.height = 500; const g = c.getContext('2d')!;
    g.fillStyle = '#888888'; g.fillRect(0, 0, 800, 500);
    g.fillStyle = '#000000'; g.fillRect(80, 100, 200, 300); g.fillRect(600, 100, 50, 50);
    g.fillStyle = '#FFFFFF'; g.fillRect(330, 100, 200, 300); g.fillRect(600, 200, 50, 50);
    return c.toDataURL('image/jpeg', 1).split(',')[1];
  });
  await page.locator('input[type=file]').setInputFiles({ name: 'black-white.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(data, 'base64') });
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
  await expect(page.getByText(/AI_PROVIDER_ERROR/)).toBeVisible();
  for (const [hex, label] of [['#000000', 'Kelompok A'], ['#FFFFFF', 'Kelompok B']]) {
    await page.getByRole('switch', { name: `Beri pola pada warna ${hex}`, exact: true }).locator('..').click();
    await page.getByRole('textbox', { name: `Nama kategori untuk warna ${hex}`, exact: true }).fill(label);
  }
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeEnabled();
  await page.getByRole('button', { name: 'Lanjut: Preview & Download' }).click();
  await expect(page.getByRole('heading', { name: 'Pola diterapkan pada 2 dari 2 kategori.' })).toBeVisible();
  expect((await providerState()).calls.map((c) => c.operation)).toEqual(['analyze']);
});

for (const width of [1280, 390]) test(`scroll, fokus, preview dan UI QA ${width}`, async ({ page }, info) => {
  await page.setViewportSize({ width, height: width === 1280 ? 720 : 844 });
  await control({ reset: true }); await page.goto('/');
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await capture(page, info, '00-empty.png');
  await page.locator('input[type=file]').setInputFiles(await fixture(page));
  await capture(page, info, '01-input.png');
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await expect(page.locator('main h1')).toBeFocused();
  await control({ hold: 'analyze' });
  await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Menganalisis…', exact: true })).toBeDisabled();
  await capture(page, info, '02-loading.png');
  await control({ release: true, hold: null, failAnalyze: true });
  await expect(page.getByText(/AI_PROVIDER_ERROR/)).toBeVisible();
  await capture(page, info, '02-error.png');
  await control({ failAnalyze: false });
  await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
  await expect(page.getByText('Hasil AI', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Tahap 1:/ }).click();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await expect(page.locator('main h1')).toBeFocused();
  await capture(page, info, '02-confirm.png');
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  await expect(page.locator('main h1')).toBeFocused();
  const headingTop = await page.locator('main h1').evaluate((e) => e.getBoundingClientRect().top);
  const headerBottom = await page.locator('header').evaluate((e) => e.getBoundingClientRect().bottom);
  expect(headingTop).toBeGreaterThanOrEqual(headerBottom);
  await capture(page, info, '03-editor.png');
  const slider = page.getByRole('slider').first(); await slider.scrollIntoViewIfNeeded(); await slider.focus();
  const y = await page.evaluate(() => scrollY); await slider.press('ArrowRight');
  await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeEnabled();
  expect(await page.evaluate(() => scrollY)).toBe(y);
  for (const name of ['Normal', 'Protan', 'Deutan', 'Tritan', 'Hitam-putih']) {
    await page.getByRole('group', { name: 'Mode simulasi perbandingan (sama untuk kedua gambar)' }).getByRole('button', { name, exact: true }).click();
    await expect(page.getByRole('img', { name: `Gambar sesudah perbaikan, mode ${name}`, exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: 'Lanjut: Preview & Download' }).click();
  await expect(page.locator('main h1')).toBeFocused();
  await capture(page, info, '04-result.png');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await expect(page.getByText(/Uji Terbaca|Siapkan soal|Jalankan uji/)).toHaveCount(0);
  await page.getByRole('button', { name: 'Kembali Edit Pola' }).click();
  await expect(page.locator('main h1')).toBeFocused();
  expect((await providerState()).calls.every((c) => c.operation === 'analyze')).toBe(true);
});

test('berganti sample menghapus mapping, guard, dan repair sebelumnya', async ({ page }) => {
  await control({ reset: true, ...examples[0] }); await page.goto('/');
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.getByRole('button', { name: /Diagram Batang 3 Kategori/ }).click();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
  await expect(page.getByText('Hasil AI', { exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Gambar ini berisi beberapa grafik yang berdiri sendiri.' }).check();
  await page.getByRole('button', { name: 'Mulai Ulang', exact: true }).click();
  await page.getByRole('button', { name: /Peta Tematik 4 Tingkat/ }).click();
  await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
  await expect(page.getByText('Hasil AI', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: 'Gambar ini berisi beberapa grafik yang berdiri sendiri.' })).not.toBeChecked();
  expect(await page.getByRole('switch').evaluateAll((elements) => elements.every((e) => !(e as HTMLInputElement).checked))).toBe(true);
  await expect(page.getByRole('button', { name: /Tahap 3:/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /Tahap 4:/ })).toBeDisabled();
});
