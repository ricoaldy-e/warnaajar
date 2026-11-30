// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { analyzeWithAi, prepareVerificationWithAi, evaluateVerificationWithAi } from '../aiApiAdapter';
import { analysis, semantic, mapping, questions, verification } from '@/modules/ai-analysis/__tests__/fixtures';
import { solidImage } from '@/modules/image-repair/__tests__/fixtures';

vi.mock('@/lib/canvas', () => ({ prepareAiImageBlob: async () => new Blob(['test'], { type: 'image/png' }) }));
afterEach(() => vi.unstubAllGlobals());
const image = solidImage(10, 10, '#FFFFFF');

it('utilise les champs multipart et réponses directs des trois opérations', async () => {
  const fetchMock = vi.fn<typeof fetch>()
    .mockResolvedValueOnce(Response.json(semantic))
    .mockResolvedValueOnce(Response.json(questions))
    .mockResolvedValueOnce(Response.json(verification));
  vi.stubGlobal('fetch', fetchMock);
  expect((await analyzeWithAi(image, analysis)).data).toEqual(semantic);
  expect((await prepareVerificationWithAi(image, mapping)).data).toEqual(questions);
  expect((await evaluateVerificationWithAi(image, image, 'deutan', questions)).data).toEqual(verification);
  expect(fetchMock.mock.calls.map(([, init]) => [...(init?.body as FormData).keys()].sort())).toEqual([
    ['analysis', 'image'], ['action', 'image', 'mapping'], ['action', 'after', 'before', 'mode', 'questions'],
  ]);
});

it.each([404, 405, 429, 502])('HTTP %i tetap error tanpa fallback hasil palsu', async (status) => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('failure', { status })));
  await expect(analyzeWithAi(image, analysis)).rejects.toThrow('HTTP');
});

it('network error tidak menghasilkan semantic palsu', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Network error')));
  await expect(analyzeWithAi(image, analysis)).rejects.toThrow('Network error');
});

it('menolak respons semantic dengan ID warna asing', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ...semantic, categories: [{ ...semantic.categories[0], colorId: 'asing' }] })));
  await expect(analyzeWithAi(image, analysis)).rejects.toThrow('tidak valid');
});
