// Manual-gated live browser QA, separate from automated mock E2E. No page.route or API requests outside the UI.
import { chromium, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { createInterface } from 'node:readline';
import { fixture, palette, canvasPixels, assertRepair } from '../tests/e2e/helpers.ts';

if (process.env.WARNA_FINAL_LIVE_APPROVED !== '1') throw new Error('Explicit live QA approval is required');
const name = process.argv[2];
if (!['two', 'four', 'ordinal'].includes(name)) throw new Error('Choose two, four or ordinal');
const count = name === 'two' ? 2 : 4, ordinal = name === 'ordinal';
const rehearsal = process.env.WARNA_LIVE_REHEARSAL === '1';
const labels = ordinal ? ['Rendah', 'Sedang', 'Tinggi', 'Sangat tinggi'] : ['Apel', 'Jeruk', 'Anggur', 'Pisang'];
const out = resolve(rehearsal ? '.next/final-live-rehearsal' : 'docs/qa/final-live', name);
await mkdir(out, { recursive: true });
const flow = { fixture: name, sourceRef: 'cf413e1', groundTruth: palette.slice(0, count).map((hex, i) =>
  ({ hex, label: labels[i], code: String.fromCharCode(65 + i), value: 10, order: ordinal ? i + 1 : null })),
  timings: {}, requests: [], corrections: [], browserErrors: [], checks: {} };
const save = async () => writeFile(join(out, 'flow.json'), JSON.stringify(flow, null, 2));
const input = createInterface({ input: process.stdin });
const commands = [], waiters = [];
input.on('line', (line) => { const value = JSON.parse(line); const waiter = waiters.shift(); if (waiter) waiter(value); else commands.push(value); });
const review = async (stage) => {
  await save(); console.log(JSON.stringify({ review: stage, fixture: name, file: join(out, 'flow.json') }));
  if (rehearsal) return {};
  const command = commands.length ? commands.shift() : await new Promise((done) => waiters.push(done));
  if (command.action === 'stop') throw new Error('Live flow stopped for review');
  return command;
};
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.setDefaultTimeout(15_000);
const pending = [];
page.on('pageerror', (error) => flow.browserErrors.push({ type: 'pageerror', message: error.message }));
page.on('console', (message) => { if (message.type() === 'error') flow.browserErrors.push({ type: 'console', message: message.text() }); });
page.on('requestfailed', (request) => flow.browserErrors.push({ type: 'requestfailed', path: new URL(request.url()).pathname }));
page.on('response', (response) => {
  const request = response.request();
  if (!/\/api\/(analyze|verify)$/.test(response.url())) return;
  const work = (async () => {
    const publicResponse = await response.json();
    const action = response.url().endsWith('/analyze') ? 'analyze' : Array.isArray(publicResponse) ? 'prepare' : 'evaluate';
    const timing = request.timing();
    const headers = await request.allHeaders();
    const entry = { action, mode: publicResponse.mode ?? null, httpStatus: response.status(), bodyBytes: headers['content-length'] ? Number(headers['content-length']) : null,
      latencyMs: Math.round(timing.responseEnd - timing.requestStart),
      response: publicResponse };
    if (entry.latencyMs < 0) entry.latencyMs = Math.round(request.timing().responseStart);
    if (action === 'analyze') flow.semantic = entry.response;
    if (action === 'prepare') flow.questions = entry.response;
    flow.requests.push(entry); await save();
    console.log(JSON.stringify({ fixture: name, action, mode: entry.mode, status: entry.httpStatus }));
  })().catch((error) => { flow.observerError = error.name; });
  pending.push(work);
});
const flush = () => Promise.all(pending);
const screenshot = async (file) => {
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: join(out, file), fullPage: true, animations: 'disabled' });
};
const timed = async (stage, task) => { const start = performance.now(); await task(); flow.timings[stage] = Math.round(performance.now() - start); await save(); };
try {
  await page.goto(rehearsal ? 'http://localhost:3100' : 'http://127.0.0.1:3107');
  const source = await fixture(page, count, ordinal);
  await writeFile(join(out, 'source.png'), source.buffer);
  await timed('uploadAndExtractionMs', async () => {
    await page.getByRole('button', { name: 'Workspace', exact: true }).click();
    await page.locator('input[type=file]').setInputFiles({ ...source, name: `live-${name}.png` });
    await expect(page.getByRole('heading', { name: 'Periksa warna', exact: true })).toBeVisible();
    for (const hex of palette.slice(0, count)) await expect(page.getByRole('button', { name: `Hapus warna ${hex}` })).toBeVisible();
  });
  const hexes = await page.getByRole('button', { name: /^Hapus warna / }).evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label').replace('Hapus warna ', '')));
  flow.analysis = { colors: hexes.map((hex, index) => ({ id: `c${index + 1}`, hex })), idSource: 'Icul documented deterministic c1..cN extraction order', threshold: 10 };
  await screenshot('01-extraction-desktop.png');
  await review('source-before-paid-analyze');
  await page.getByRole('button', { name: 'Lanjut: Pahami' }).click();
  await timed('semanticMs', async () => {
    await page.getByRole('button', { name: 'Analisis dengan AI', exact: true }).click();
    await screenshot('02-analyze-loading.png');
    await expect(page.getByText('Hasil AI', { exact: true })).toBeVisible({ timeout: 60_000 });
    await flush();
  });
  await screenshot('03-semantic-review.png');
  await review('semantic-ground-truth-review');
  await page.getByRole('group', { name: 'Jenis data', exact: true }).getByRole('button', { name: ordinal ? 'Bertingkat' : 'Kategori', exact: true }).click();
  for (const swatch of flow.analysis.colors) {
    const ground = flow.groundTruth.find((entry) => entry.hex === swatch.hex);
    const category = flow.semantic.categories.find((entry) => entry.colorId === swatch.id);
    const expected = { colorId: swatch.id, included: Boolean(ground), label: ground?.label ?? category?.label ?? null, order: ground?.order ?? null };
    if (!category || category.included !== expected.included || category.label !== expected.label || category.order !== expected.order)
      flow.corrections.push({ kind: 'mapping', hex: swatch.hex, before: category ?? null, after: expected });
    const toggle = page.getByRole('switch', { name: `Beri pola pada warna ${swatch.hex}`, exact: true });
    if (await toggle.isChecked() !== expected.included) await toggle.locator('..').click();
    await page.getByRole('textbox', { name: `Nama kategori untuk warna ${swatch.hex}`, exact: true }).fill(expected.label ?? '');
    if (ordinal && ground) await page.getByRole('spinbutton', { name: `Urutan tingkat untuk warna ${swatch.hex}`, exact: true }).fill(String(expected.order));
  }
  flow.mapping = { dataType: ordinal ? 'ordinal' : 'categorical', categories: await Promise.all(flow.analysis.colors.map(async (swatch) => {
    const included = await page.getByRole('switch', { name: `Beri pola pada warna ${swatch.hex}`, exact: true }).isChecked();
    const label = (await page.getByRole('textbox', { name: `Nama kategori untuk warna ${swatch.hex}`, exact: true }).inputValue()).trim() || null;
    const order = ordinal && included ? Number(await page.getByRole('spinbutton', { name: `Urutan tingkat untuk warna ${swatch.hex}`, exact: true }).inputValue()) : null;
    return { colorId: swatch.id, included, label, order };
  })) };
  await timed('confirmAndRepairMs', async () => {
    await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
    await expect(page.getByRole('img', { name: 'Gambar sesudah perbaikan, mode Normal', exact: true })).toBeVisible();
  });
  const before = await canvasPixels(page, 'Gambar asli sebelum perbaikan, mode Normal');
  const initial = await canvasPixels(page, 'Gambar sesudah perbaikan, mode Normal');
  assertRepair(before, initial, count);
  await timed('customPatternMs', async () => {
    const group = page.getByRole('group', { name: `Jenis pola untuk ${labels[0]}`, exact: true });
    if (ordinal) await group.getByRole('button', { name: 'Garis Horizontal', exact: true }).click();
    else {
      const slider = group.locator('..').getByRole('slider');
      await slider.focus(); await slider.press('ArrowRight'); await slider.press('ArrowRight');
    }
    await expect(page.getByRole('button', { name: 'Lanjut: Uji & Unduh' })).toBeEnabled();
  });
  const repaired = await canvasPixels(page, 'Gambar sesudah perbaikan, mode Normal');
  assertRepair(before, repaired, count);
  flow.checks.customPatternChangedPixels = createHash('sha256').update(Uint8Array.from(initial)).digest('hex') !== createHash('sha256').update(Uint8Array.from(repaired)).digest('hex');
  flow.checks.maskAndTextAndAlpha = true;
  await screenshot('04-pattern-normal.png');
  for (const mode of ['Protan', 'Deutan', 'Tritan', 'Hitam-putih']) {
    await page.getByRole('group', { name: 'Mode simulasi perbandingan (sama untuk kedua gambar)' }).getByRole('button', { name: mode, exact: true }).click();
    await screenshot(`05-preview-${mode}.png`);
  }
  await page.getByRole('button', { name: 'Lanjut: Uji & Unduh' }).click();
  await timed('prepareMs', async () => {
    await page.getByRole('button', { name: 'Siapkan soal', exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Pertanyaan 1', exact: true })).toBeVisible({ timeout: 60_000 });
    await flush();
  });
  await screenshot('06-question-review.png');
  const command = await review('question-and-answer-ground-truth-review');
  for (const correction of command.questions ?? []) {
    if (correction.question) await page.getByRole('textbox', { name: `Pertanyaan ${correction.number}`, exact: true }).fill(correction.question);
    if (correction.expectedAnswer) await page.getByRole('textbox', { name: `Kunci jawaban pertanyaan ${correction.number}`, exact: true }).fill(correction.expectedAnswer);
    flow.corrections.push({ kind: 'question', ...correction });
  }
  flow.reviewedQuestions = await Promise.all(flow.questions.map(async (question, index) => ({ id: question.id,
    question: await page.getByRole('textbox', { name: `Pertanyaan ${index + 1}`, exact: true }).inputValue(),
    expectedAnswer: await page.getByRole('textbox', { name: `Kunci jawaban pertanyaan ${index + 1}`, exact: true }).inputValue() })));
  await timed('evaluateFourModesMs', async () => {
    await page.getByRole('button', { name: 'Jalankan uji', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Jalankan uji', exact: true })).toBeEnabled({ timeout: 220_000 });
    await flush();
  });
  await screenshot('07-report-desktop.png');
  await page.setViewportSize({ width: 390, height: 844 });
  flow.checks.mobileNoOverflow = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  await screenshot('08-report-mobile.png');
  const downloadEvent = page.waitForEvent('download');
  await timed('downloadMs', async () => {
    await page.getByRole('button', { name: 'Unduh PNG', exact: true }).click();
    const download = await downloadEvent; await download.saveAs(join(out, 'repaired-normal.png'));
  });
  const png = await readFile(join(out, 'repaired-normal.png'));
  expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  const decoded = await page.evaluate(async (base64) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const c = document.createElement('canvas'); c.width = bitmap.width; c.height = bitmap.height;
    const ctx = c.getContext('2d'); ctx.drawImage(bitmap, 0, 0); bitmap.close();
    return { width: c.width, height: c.height, pixels: Array.from(ctx.getImageData(0, 0, c.width, c.height).data) };
  }, png.toString('base64'));
  expect(decoded.width).toBe(800); expect(decoded.height).toBe(500);
  expect(decoded.pixels).toEqual(repaired);
  flow.checks.downloadMatchesNormalPreview = true;
  flow.results = flow.requests.filter((entry) => entry.action === 'evaluate').map((entry) => ({ mode: entry.mode,
    status: entry.httpStatus, total: entry.response.items?.length,
    beforeCorrect: entry.response.items?.filter((item) => item.before.status === 'correct').length,
    afterCorrect: entry.response.items?.filter((item) => item.after.status === 'correct').length }));
  flow.status = flow.results.length === 4 && flow.results.every((entry) => entry.status === 200) ? 'complete' : 'evaluation-errors';
  await save(); console.log(JSON.stringify({ fixture: name, status: flow.status, results: flow.results, browserErrors: flow.browserErrors }));
} catch (error) {
  flow.status = 'stopped'; flow.failure = { type: error.name, message: error.message.slice(0, 300) };
  await screenshot('failure.png').catch(() => undefined); await flush().catch(() => undefined); await save();
  console.log(JSON.stringify({ fixture: name, status: 'stopped', type: error.name })); process.exitCode = 1;
} finally { await browser.close(); input.close(); }
