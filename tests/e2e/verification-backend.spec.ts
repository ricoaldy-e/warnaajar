import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { control, providerState } from './helpers';

test('verification backend tetap blind, empat mode, scoring, dan retry eksplisit', async ({ request }) => {
  await control({ reset: true });
  const png = { name: 'source.png', mimeType: 'image/png', buffer: await readFile('public/examples/diagram-batang-3-kategori.png') };
  const mapping = { dataType: 'categorical', categories: [
    { colorId: 'c1', label: 'Apel', included: true, order: null },
    { colorId: 'c2', label: 'Jeruk', included: true, order: null },
  ] };
  const prepared = await request.post('/api/verify', { multipart: { action: 'prepare', image: png, mapping: JSON.stringify(mapping) } });
  expect(prepared.status()).toBe(200);
  const questions = await prepared.json();
  const results = [];
  for (const mode of ['protan', 'deutan', 'tritan', 'grayscale']) {
    const response = await request.post('/api/verify', { multipart: { action: 'evaluate', mode, before: png, after: png, questions: JSON.stringify(questions) } });
    expect(response.status()).toBe(200);
    const result = await response.json(); results.push(result);
    expect(result.items.every((item: { before: { status: string }; after: { status: string } }) => item.before.status === 'uncertain' && item.after.status === 'correct')).toBe(true);
  }
  const before = (await providerState()).calls.length;
  await control({ failAnswerPair: 4 });
  const multipart = { action: 'evaluate', mode: 'deutan', before: png, after: png, questions: JSON.stringify(questions) };
  expect((await request.post('/api/verify', { multipart })).status()).toBe(502);
  await control({ failAnswerPair: -1 });
  expect((await request.post('/api/verify', { multipart })).status()).toBe(200);
  const { calls } = await providerState();
  expect(calls.length - before).toBe(4);
  expect(calls.every((c) => c.strict && !c.keyLeaked)).toBe(true);
  expect(new Set(calls.filter((c) => c.operation === 'answer').map((c) => JSON.stringify(c.metadata.questions))).size).toBe(1);
  expect(results.map((r) => r.mode)).toEqual(['protan', 'deutan', 'tritan', 'grayscale']);
  // Identical fixture inputs test the HTTP contract; CVD pixels are covered by UI/engine tests.
});
