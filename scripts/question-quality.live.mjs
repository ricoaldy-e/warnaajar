// Focused opt-in UI audit. AI calls are prepare only, plus four blind evaluate requests on the demo.
import { chromium, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline';

if (process.env.WARNA_QUESTION_QUALITY_LIVE_APPROVED !== '1') throw new Error('Explicit question-quality live approval required');
const name = process.argv[2], rehearsal = process.env.WARNA_LIVE_REHEARSAL === '1';
const fixtures = {
  demo: { path: '01-grafik-dua-kategori.png', ordinal: false, targets: [
    { point: [230, 500], label: 'Belum tuntas' }, { point: [340, 500], label: 'Tuntas' },
  ], groundTruth: { Matematika: { 'Belum tuntas': 12, Tuntas: 24 }, IPA: { 'Belum tuntas': 16, Tuntas: 20 }, 'Bahasa Indonesia': { 'Belum tuntas': 10, Tuntas: 26 } } },
  four: { path: 'scripts/fixtures/semantic-four.png', ordinal: false, targets: [
    { point: [140, 500], label: 'Apel' }, { point: [275, 500], label: 'Jeruk' },
    { point: [410, 500], label: 'Melon' }, { point: [545, 500], label: 'Anggur' },
  ], groundTruth: { A: 'Apel', B: 'Jeruk', C: 'Melon', D: 'Anggur', note: 'No numerical scale is visible; do not invent values.' } },
  map: { path: 'scripts/fixtures/prepare-ordinal-map.png', ordinal: true, targets: [
    { point: [200, 200], label: 'Rendah', order: 1 }, { point: [200, 350], label: 'Sedang', order: 2 },
    { point: [200, 500], label: 'Tinggi', order: 3 },
  ], groundTruth: { Utara: 'Rendah', Tengah: 'Sedang', Selatan: 'Tinggi', meaning: 'Risiko banjir' } },
};
const config = fixtures[name];
if (!config) throw new Error('Choose demo, four or map');
const out = resolve(rehearsal ? '.next/question-quality-rehearsal' : 'docs/qa/question-quality', name);
await mkdir(out, { recursive: true });
const source = await readFile(config.path);
await writeFile(join(out, 'source.png'), source);
const flow = { fixture: name, sourcePath: config.path, sourceSha256: createHash('sha256').update(source).digest('hex'),
  groundTruth: config.groundTruth, requests: [], browserErrors: [], review: null };
const save = () => writeFile(join(out, 'flow.json'), JSON.stringify(flow, null, 2));
const lines = createInterface({ input: process.stdin });
const queued = [], waiting = [];
lines.on('line', (line) => { const command = JSON.parse(line); const next = waiting.shift(); if (next) next(command); else queued.push(command); });
async function review(stage) {
  await save(); console.log(JSON.stringify({ fixture: name, review: stage, file: join(out, 'flow.json') }));
  if (rehearsal) return {};
  const command = queued.length ? queued.shift() : await new Promise((done) => waiting.push(done));
  if (command.action === 'stop') throw new Error('Stopped for review');
  return command;
}
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
page.setDefaultTimeout(15_000);
const pending = [];
page.on('pageerror', (error) => flow.browserErrors.push({ type: 'pageerror', message: error.message }));
page.on('console', (message) => { if (message.type() === 'error') flow.browserErrors.push({ type: 'console', message: message.text() }); });
page.on('response', (response) => {
  if (!response.url().endsWith('/api/verify')) return;
  const work = (async () => {
    const value = await response.json(), timing = response.request().timing();
    const entry = { status: response.status(), latencyMs: Math.round(timing.responseEnd - timing.requestStart), value };
    flow.requests.push(entry);
    if (Array.isArray(value)) flow.questions = value;
    await save(); console.log(JSON.stringify({ fixture: name, status: entry.status, mode: value.mode ?? 'prepare' }));
  })().catch((error) => { flow.collectorError = error.name; });
  pending.push(work);
});
async function shot(filename) {
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: join(out, filename), fullPage: true, animations: 'disabled' });
}
try {
  await page.goto(rehearsal ? 'http://127.0.0.1:3100' : 'http://127.0.0.1:3108');
  flow.targets = await page.evaluate(async ({ base64, targets }) => {
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const c = document.createElement('canvas'); c.width = bitmap.width; c.height = bitmap.height;
    const ctx = c.getContext('2d'); ctx.drawImage(bitmap, 0, 0); bitmap.close();
    return targets.map(({ point, ...target }) => {
      const rgb = ctx.getImageData(point[0], point[1], 1, 1).data;
      return { ...target, hex: '#' + [...rgb].slice(0, 3).map((value) => value.toString(16).padStart(2, '0')).join('').toUpperCase() };
    });
  }, { base64: source.toString('base64'), targets: config.targets });
  await page.getByRole('button', { name: 'Workspace', exact: true }).click();
  await page.locator('input[type=file]').setInputFiles({ name: `${name}.png`, mimeType: 'image/png', buffer: source });
  await expect(page.getByRole('heading', { name: 'Periksa warna', exact: true })).toBeVisible();
  for (const target of flow.targets) await expect(page.getByRole('button', { name: `Hapus warna ${target.hex}`, exact: true })).toBeVisible();
  await shot('01-color-analysis.png');
  await page.getByRole('button', { name: 'Lanjut: Pahami' }).click();
  await page.getByRole('group', { name: 'Jenis data', exact: true }).getByRole('button', { name: config.ordinal ? 'Bertingkat' : 'Kategori', exact: true }).click();
  for (const target of flow.targets) {
    const toggle = page.getByRole('switch', { name: `Beri pola pada warna ${target.hex}`, exact: true });
    if (!await toggle.isChecked()) await toggle.locator('..').click();
    await page.getByRole('textbox', { name: `Nama kategori untuk warna ${target.hex}`, exact: true }).fill(target.label);
    if (config.ordinal) await page.getByRole('spinbutton', { name: `Urutan tingkat untuk warna ${target.hex}`, exact: true }).fill(String(target.order));
  }
  await page.getByRole('button', { name: 'Konfirmasi & Terapkan Pola' }).click();
  await expect(page.getByRole('button', { name: 'Lanjut: Uji & Unduh' })).toBeEnabled();
  await shot('02-repair.png');
  await page.getByRole('button', { name: 'Lanjut: Uji & Unduh' }).click();
  for (;;) {
    const responseEvent = page.waitForResponse((response) => response.url().endsWith('/api/verify'), { timeout: 60_000 });
    await page.getByRole('button', { name: 'Siapkan soal', exact: true }).click();
    const response = await responseEvent; await response.finished(); await Promise.all(pending);
    if (response.ok()) break;
    await shot('prepare-error.png');
    const command = await review('prepare-error-explicit-retry-or-stop');
    if (command.action !== 'retry') throw new Error('No retry authorized by QA reviewer');
  }
  await expect(page.getByRole('textbox', { name: 'Pertanyaan 1', exact: true })).toBeVisible();
  await shot('03-generated-questions.png');
  const command = await review('ground-truth-questions-and-keys');
  flow.review = command;
  for (const edit of command.questions ?? []) {
    if (edit.question) await page.getByRole('textbox', { name: `Pertanyaan ${edit.number}`, exact: true }).fill(edit.question);
    if (edit.expectedAnswer) await page.getByRole('textbox', { name: `Kunci jawaban pertanyaan ${edit.number}`, exact: true }).fill(edit.expectedAnswer);
  }
  flow.reviewedQuestions = await Promise.all(flow.questions.map(async (question, i) => ({ id: question.id,
    question: await page.getByRole('textbox', { name: `Pertanyaan ${i + 1}`, exact: true }).inputValue(),
    expectedAnswer: await page.getByRole('textbox', { name: `Kunci jawaban pertanyaan ${i + 1}`, exact: true }).inputValue() })));
  if (name === 'demo') {
    await page.getByRole('button', { name: 'Jalankan uji', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Jalankan uji', exact: true })).toBeEnabled({ timeout: 220_000 });
    await Promise.all(pending);
    flow.evaluation = flow.requests.filter((entry) => entry.value.mode).map((entry) => entry.value);
    await shot('04-four-mode-results.png');
  }
  flow.status = 'complete'; await save();
  console.log(JSON.stringify({ fixture: name, status: flow.status, requests: flow.requests.length }));
} catch (error) {
  flow.status = 'stopped'; flow.failure = { type: error.name, message: error.message.slice(0, 500) };
  await shot('failure.png').catch(() => undefined); await save();
  console.log(JSON.stringify({ fixture: name, status: flow.status, type: error.name })); process.exitCode = 1;
} finally { await browser.close(); lines.close(); }
