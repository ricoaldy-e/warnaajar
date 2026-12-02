// Live QA for the current four-step product. Run against `next start`, without the E2E transport.
import { chromium, expect } from '@playwright/test';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';

if (process.env.WARNA_FINAL_LIVE_APPROVED !== '1') throw new Error('Live QA must be explicitly authorized');
if (process.env.E2E_PROVIDER_URL || /provider-transport/.test(process.env.NODE_OPTIONS ?? '')) throw new Error('Disable mock transport');
const baseURL = process.env.WARNA_LIVE_URL ?? 'http://127.0.0.1:3107';
const out = resolve('docs/qa/predeploy-2026-12-02');
await mkdir(out, { recursive: true });
const palette = ['#45934F', '#CD4949', '#4169E1', '#E4C34D', '#9C27B0'];
const cases = [
  { id: 'sample-bar', title: 'Diagram Batang 3 Kategori', labels: ['Hutan', 'Permukiman', 'Pertanian'], colors: palette.slice(0, 3), visualType: 'bar' },
  { id: 'sample-map', title: 'Peta Tematik 4 Tingkat', labels: ['Rendah', 'Sedang', 'Tinggi', 'Sangat Tinggi'], colors: ['#D9F0A3', '#78C679', '#31A354', '#006837'], visualType: 'map', ordinal: true },
  { id: 'sample-grouped', title: 'Grafik 4 Kategori · Dua Bulan', labels: ['Apel', 'Jeruk', 'Anggur', 'Pisang'], colors: palette.slice(0, 4), visualType: 'bar' },
  ...['png', 'jpeg', 'pie', 'table', 'line', 'five'].map((kind) => ({ id: `upload-${kind}`, kind, labels: ['Apel', 'Jeruk', 'Anggur', 'Pisang', 'Manggis'].slice(0, kind === 'five' ? 5 : 2), colors: palette.slice(0, kind === 'five' ? 5 : 2), visualType: ['pie', 'table', 'line'].includes(kind) ? kind : 'bar' })),
].filter((config) => process.argv.length < 3 || process.argv.slice(2).includes(config.id));
const previous = JSON.parse(await readFile(join(out, 'summary.json'), 'utf8').catch(() => '{}'));
const summary = { startedAt: new Date().toISOString(), baseURL, productionBuild: true, mocked: false, cases: (previous.cases ?? []).filter((flow) => !cases.some((config) => config.id === flow.id)) };
const browser = await chromium.launch({ channel: 'chrome' });
const save = () => writeFile(join(out, 'summary.json'), JSON.stringify(summary, null, 2));

async function imageFixture(page, config) {
  const base64 = await page.evaluate(({ kind, labels, colors }) => {
    const canvas = document.createElement('canvas'); canvas.width = 1000; canvas.height = 700;
    const g = canvas.getContext('2d');
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, 1000, 700);
    const text = (s, x, y) => { g.fillStyle = '#1E293B'; g.font = '24px Arial'; g.fillText(s, x, y); };
    text(`Visual ${kind} — fixture QA buatan tim`, 40, 50);
    text('Legenda kategori', 720, 120);
    labels.forEach((label, i) => { g.fillStyle = colors[i]; g.fillRect(720, 150 + 90 * i, 48, 48); text(label, 790, 181 + 90 * i); });
    if (kind === 'pie') {
      colors.forEach((color, i) => { g.fillStyle = color; g.beginPath(); g.moveTo(330, 360); g.arc(330, 360, 220, Math.PI * i, Math.PI * (i + 1)); g.closePath(); g.fill(); });
    } else if (kind === 'table') {
      ['Siswa', 'Kegiatan'].forEach((s, i) => text(s, 100 + i * 260, 155));
      colors.forEach((color, i) => { g.fillStyle = color; g.fillRect(80, 200 + 150 * i, 540, 130); text(`Kelompok ${i + 1}`, 100, 270 + 150 * i); });
    } else if (kind === 'line') {
      colors.forEach((color, i) => { g.strokeStyle = color; g.lineWidth = 20; g.beginPath(); g.moveTo(80, 250 + 180 * i); g.lineTo(300, 200 + 180 * i); g.lineTo(600, 250 + 180 * i); g.stroke(); });
    } else {
      colors.forEach((color, i) => { g.fillStyle = color; g.fillRect(70 + i * 120, 220 - 10 * i, 75, 320 + 10 * i); text(String(20 + i), 80 + i * 120, 200 - 10 * i); });
    }
    text('Fixture pengujian, bukan hasil AI.', 40, 660);
    return canvas.toDataURL(kind === 'jpeg' ? 'image/jpeg' : 'image/png', 0.92).split(',')[1];
  }, config);
  return { name: `${config.id}.${config.kind === 'jpeg' ? 'jpg' : 'png'}`, mimeType: config.kind === 'jpeg' ? 'image/jpeg' : 'image/png', buffer: Buffer.from(base64, 'base64') };
}

async function auditPixels(page, colors, base64 = null) {
  return page.evaluate(async ({ colors, base64 }) => {
    const source = document.querySelector('canvas[aria-label="Gambar asli sebelum perbaikan, mode Normal"]');
    const result = document.querySelector('canvas[aria-label="Gambar sesudah perbaikan, mode Normal"]');
    const a = source.getContext('2d').getImageData(0, 0, source.width, source.height).data;
    const b = result.getContext('2d').getImageData(0, 0, result.width, result.height).data;
    const counts = Object.fromEntries(colors.map((hex) => [hex, 0]));
    let changed = 0, alphaChanged = 0, textChanged = 0, outsideChanged = 0, pngMismatches = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (a[i + 3] !== b[i + 3]) alphaChanged++;
      if (a[i] === b[i] && a[i + 1] === b[i + 1] && a[i + 2] === b[i + 2]) continue;
      changed++;
      if (a[i] === 30 && a[i + 1] === 41 && a[i + 2] === 59) textChanged++;
      const hex = '#' + [...a.slice(i, i + 3)].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
      if (hex in counts) counts[hex]++; else outsideChanged++;
    }
    let decodedDimensions = null;
    if (base64) {
      const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
      const c = document.createElement('canvas'); c.width = bitmap.width; c.height = bitmap.height;
      const g = c.getContext('2d'); g.drawImage(bitmap, 0, 0); bitmap.close();
      decodedDimensions = [c.width, c.height];
      const png = g.getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < png.length; i++) if (png[i] !== b[i]) pngMismatches++;
    }
    const hash = async (bytes) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map((v) => v.toString(16).padStart(2, '0')).join('');
    return { width: result.width, height: result.height, sameDimensions: source.width === result.width && source.height === result.height, changed, alphaChanged, textChanged, outsideChanged, counts, pngMismatches, decodedDimensions, sourceHash: await hash(a), resultHash: await hash(b) };
  }, { colors, base64 });
}

try {
  for (const config of cases) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage(); page.setDefaultTimeout(15_000);
    const dir = join(out, config.id); await mkdir(dir, { recursive: true });
    const flow = { id: config.id, startedAt: new Date().toISOString(), status: 'running', requests: [], errors: [], corrections: [] };
    summary.cases.push(flow);
    page.on('pageerror', (error) => flow.errors.push(error.message));
    page.on('console', (message) => { if (message.type() === 'error') flow.errors.push(message.text()); });
    page.on('requestfailed', (request) => flow.errors.push(`${request.method()} ${new URL(request.url()).pathname}: ${request.failure()?.errorText}`));
    page.on('request', (request) => { if (new URL(request.url()).pathname.startsWith('/api/')) flow.requests.push({ path: new URL(request.url()).pathname, method: request.method() }); });
    const shot = async (name) => { await page.evaluate(() => scrollTo(0, 0)); await page.screenshot({ path: join(dir, name), fullPage: true, animations: 'disabled' }); };
    try {
      await page.goto(baseURL); await page.getByRole('button', { name: 'Workspace', exact: true }).click();
      if (config.title) await page.getByRole('button', { name: new RegExp(config.title) }).click();
      else { const file = await imageFixture(page, config); await writeFile(join(dir, file.name), file.buffer); await page.locator('input[type=file]').setInputFiles(file); }
      await page.getByRole('button', { name: 'Lanjut: Periksa & Konfirmasi' }).click();
      await shot('01-source.png');
      const start = performance.now();
      const responseEvent = page.waitForResponse((r) => new URL(r.url()).pathname === '/api/analyze', { timeout: 60_000 });
      await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
      const response = await responseEvent;
      flow.httpStatus = response.status(); flow.analyzeMs = Math.round(performance.now() - start); flow.semantic = await response.json();
      expect(flow.httpStatus).toBe(200);
      await expect(page.getByText('Hasil AI', { exact: true })).toBeVisible();
      await shot('02-ai-mapping.png');
      flow.semanticMatches = { visualType: flow.semantic.visualType === config.visualType, dataType: flow.semantic.dataType === (config.ordinal ? 'ordinal' : 'categorical'), includedCount: flow.semantic.categories.filter((c) => c.included).length === config.colors.length };
      // Record every human-style correction; never count corrected labels as AI accuracy.
      const others = page.locator('details').filter({ hasText: 'Warna lain — periksa bila diperlukan' });
      if (await others.count()) await others.locator('summary').click();
      const hexes = await page.locator('button[aria-label^="Hapus warna "]').evaluateAll((buttons) => buttons.map((b) => b.getAttribute('aria-label').replace('Hapus warna ', '')));
      if (config.kind === 'jpeg') {
        // JPEG changes RGB values; use the extracted swatches closest to the source palette.
        config.sourceColors = [...config.colors];
        const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
        config.colors = config.colors.map((hex) => {
          const color = rgb(hex);
          const distance = (candidate) => Math.hypot(...rgb(candidate).map((v, i) => v - color[i]));
          const closest = [...hexes].sort((a, b) => distance(a) - distance(b))[0];
          expect(distance(closest)).toBeLessThan(10);
          return closest;
        });
        flow.jpegSwatches = config.colors;
      }
      for (const hex of config.colors) expect(hexes).toContain(hex);
      await page.getByRole('button', { name: config.ordinal ? 'Kategori bertingkat (Berurutan)' : 'Kategori tanpa tingkatan (Tidak Berurutan)', exact: true }).click();
      for (const hex of hexes) {
        const i = config.colors.indexOf(hex), included = i >= 0;
        const toggle = page.getByRole('switch', { name: `Beri pola pada warna ${hex}`, exact: true });
        if (await toggle.isChecked() !== included) { flow.corrections.push({ hex, included }); await toggle.focus(); await toggle.press('Space'); }
        if (included) {
          const field = page.getByRole('textbox', { name: `Nama kategori untuk warna ${hex}`, exact: true });
          if ((await field.inputValue()).toLowerCase() !== config.labels[i].toLowerCase()) flow.corrections.push({ hex, labelBefore: await field.inputValue(), labelAfter: config.labels[i] });
          await field.fill(config.labels[i]);
          if (config.ordinal) await page.getByRole('spinbutton', { name: `Urutan tingkat untuk warna ${hex}`, exact: true }).fill(String(i + 1));
        }
      }
      if (config.kind === 'five') {
        await expect(page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' })).toBeDisabled();
        await expect(page.getByText('5/4 kategori dipilih', { exact: false })).toBeVisible();
        await expect(page.getByRole('button', { name: /Tahap 3:/ })).toBeDisabled();
        flow.blockedUnsupported = true;
      } else {
        await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
        await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeEnabled();
        const initial = await auditPixels(page, config.colors);
        expect(initial.sameDimensions).toBe(true); expect(initial.changed).toBeGreaterThan(0); expect(initial.textChanged).toBe(0); expect(initial.alphaChanged).toBe(0);
        if (config.kind !== 'jpeg') expect(initial.outsideChanged).toBe(0);
        for (const count of Object.values(initial.counts)) expect(count).toBeGreaterThan(0);
        const slider = page.getByRole('group', { name: `Jenis pola untuk ${config.labels[0]}`, exact: true }).locator('..').getByRole('slider');
        await slider.focus(); await slider.press('ArrowRight');
        await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeEnabled();
        const edited = await auditPixels(page, config.colors);
        expect(edited.resultHash).not.toBe(initial.resultHash);
        await shot('03-pattern-editor.png');
        await page.getByRole('button', { name: 'Lanjut: Preview & Download' }).click();
        await expect(page.getByRole('heading', { name: `Pola diterapkan pada ${config.colors.length} dari ${config.colors.length} kategori.`, exact: true })).toBeVisible();
        const modes = page.getByRole('group', { name: 'Mode simulasi perbandingan (sama untuk kedua gambar)' });
        flow.previewHashes = {};
        for (const mode of ['Normal', 'Protan', 'Deutan', 'Tritan', 'Hitam-putih']) {
          await modes.getByRole('button', { name: mode, exact: true }).click();
          flow.previewHashes[mode] = await page.getByRole('img', { name: `Gambar sesudah perbaikan, mode ${mode}`, exact: true }).evaluate(async (c) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', c.getContext('2d').getImageData(0, 0, c.width, c.height).data))].map((v) => v.toString(16).padStart(2, '0')).join(''));
        }
        expect(new Set(Object.values(flow.previewHashes)).size).toBe(5);
        // Download while grayscale is selected: exported pixels must still equal the normal result.
        const downloadEvent = page.waitForEvent('download'); await page.getByRole('button', { name: 'Unduh PNG', exact: true }).click();
        const download = await downloadEvent; expect(await download.failure()).toBeNull();
        const path = join(dir, 'result-normal.png'); await download.saveAs(path); const png = await readFile(path);
        expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
        await modes.getByRole('button', { name: 'Normal', exact: true }).click();
        flow.integrity = await auditPixels(page, config.colors, png.toString('base64'));
        expect(flow.integrity.pngMismatches).toBe(0); expect(flow.integrity.sourceHash).toBe(initial.sourceHash); expect(flow.integrity.resultHash).toBe(edited.resultHash);
        expect(flow.integrity.decodedDimensions).toEqual([initial.width, initial.height]);
        flow.warnings = (await page.getByRole('alert').allTextContents()).map((text) => text.trim()).filter(Boolean);
        await shot('04-result-desktop.png');
        await page.setViewportSize({ width: 390, height: 844 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await shot('05-result-mobile.png');
        await page.getByRole('button', { name: 'Kembali Edit Pola' }).click();
        await page.getByRole('button', { name: 'Reset', exact: true }).click();
        await expect(page.getByRole('button', { name: 'Lanjut: Preview & Download' })).toBeEnabled();
        expect((await auditPixels(page, config.colors)).resultHash).toBe(initial.resultHash);
        await page.getByRole('button', { name: 'Mulai Ulang', exact: true }).click();
        await expect(page.getByRole('button', { name: /Tahap 4:/ })).toBeDisabled();
      }
      expect(flow.requests.map((r) => r.path)).toEqual(['/api/analyze']);
      expect(flow.errors).toEqual([]);
      flow.status = 'passed';
    } catch (error) {
      flow.status = 'failed'; flow.failure = String(error); await shot('failure.png').catch(() => {});
    } finally {
      await writeFile(join(dir, 'flow.json'), JSON.stringify(flow, null, 2)); await save(); await context.close();
      console.log(JSON.stringify({ id: flow.id, status: flow.status, httpStatus: flow.httpStatus, analyzeMs: flow.analyzeMs, corrections: flow.corrections.length, semanticMatches: flow.semanticMatches, failure: flow.failure }));
    }
  }
} finally {
  await browser.close(); summary.finishedAt = new Date().toISOString(); await save();
}
if (summary.cases.some((c) => c.status !== 'passed')) process.exitCode = 1;
