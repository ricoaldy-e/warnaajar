/**
 * Adapter API AI Modul 2 (Steven) dengan fallback mock deterministik sementara.
 * Saat route `/api/analyze` dan `/api/verify` tersedia, respons asli langsung dipakai.
 */
import type {
  AnalysisContext,
  ApiErrorResponse,
  ColorAnalysisResult,
  ConfirmedMapping,
  PatternKind,
  SemanticAnalysis,
  SemanticCategory,
  SimulatedMode,
  VerificationItem,
  VerificationQuestion,
  VerificationResult,
} from '@/types';
import { prepareAiImageBlob } from '@/lib/canvas';

const PATTERN_CYCLE: readonly PatternKind[] = [
  'diagonal',
  'dots',
  'horizontal',
  'crosshatch',
];

function isNeutralHex(hex: string): boolean {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return sat < 0.15 || lum > 0.94 || lum < 0.14;
}

async function parseApiError(response: Response): Promise<string> {
  try {
    const json = (await response.json()) as Partial<ApiErrorResponse>;
    if (json.error?.message) {
      return `${json.error.code ?? 'ERROR'}: ${json.error.message}`;
    }
  } catch {
    // Response bukan JSON.
  }
  return `Permintaan gagal dengan status HTTP ${response.status}.`;
}

function buildMockSemanticAnalysis(
  colorAnalysis: ColorAnalysisResult,
): SemanticAnalysis {
  let categoryIdx = 0;
  const categories: SemanticCategory[] = colorAnalysis.colors.map((swatch) => {
    if (isNeutralHex(swatch.hex)) {
      const lum =
        (parseInt(swatch.hex.slice(1, 3), 16) +
          parseInt(swatch.hex.slice(3, 5), 16) +
          parseInt(swatch.hex.slice(5, 7), 16)) /
        3;
      return {
        colorId: swatch.id,
        label: lum > 128 ? 'Latar Belakang' : 'Teks / Garis Batas',
        included: false,
        order: null,
      };
    }

    categoryIdx += 1;
    return {
      colorId: swatch.id,
      label: `Kategori ${categoryIdx}`,
      included: true,
      order: null,
      suggestedPattern: PATTERN_CYCLE[(categoryIdx - 1) % PATTERN_CYCLE.length],
    };
  });

  const warnings: string[] = [];
  if (categoryIdx > 4) {
    warnings.push(
      `Terdeteksi ${categoryIdx} kategori warna. Batas MVP mendukung maksimal 4 kategori informasi dalam 1 visual.`,
    );
  }
  if (colorAnalysis.conflicts.length === 0) {
    warnings.push(
      'Tidak ditemukan pasangan warna di bawah ambang konflik ΔE pada simulasi.',
    );
  }

  return {
    visualType: 'unknown',
    dataType: 'categorical',
    categories,
    explanation:
      colorAnalysis.conflicts.length > 0
        ? `Mock Dev: Ditemukan ${colorAnalysis.conflicts.length} potensi pasangan warna sulit dibedakan. Periksa dan sesuaikan label kategori dari legenda gambar Anda.`
        : 'Mock Dev: Tidak ada konflik ΔE di bawah ambang, namun Anda tetap dapat meninjau label kategori.',
    warnings,
  };
}

function buildMockQuestions(
  mapping: ConfirmedMapping,
): VerificationQuestion[] {
  const included = mapping.categories.filter((c) => c.included);
  return included.slice(0, 3).map((cat, idx) => ({
    id: `q${idx + 1}`,
    question: `Area atau elemen manakah yang merepresentasikan "${cat.label ?? cat.colorId}"?`,
    expectedAnswer: cat.label ?? cat.colorId,
  }));
}

function buildMockVerificationResult(
  mode: SimulatedMode,
  questions: VerificationQuestion[],
): VerificationResult {
  const items: VerificationItem[] = questions.map((q, idx) => ({
    question: q,
    before:
      idx === 0 && mode !== 'grayscale'
        ? { answer: null, status: 'uncertain' }
        : { answer: q.expectedAnswer, status: 'correct' },
    after: { answer: q.expectedAnswer, status: 'correct' },
  }));

  return {
    mode,
    items,
    warnings: [
      'Hasil ini berasal dari mock dev lokal (endpoint /api/verify belum aktif).',
    ],
  };
}

export async function analyzeWithAi(
  image: ImageData,
  colorAnalysis: ColorAnalysisResult,
  context?: AnalysisContext,
): Promise<{ data: SemanticAnalysis; isMock: boolean }> {
  const blob = await prepareAiImageBlob(image);
  const form = new FormData();
  form.append('image', blob, 'source.png');
  form.append('analysis', JSON.stringify(colorAnalysis));
  if (context && (context.subject || context.grade)) {
    form.append('context', JSON.stringify(context));
  }

  try {
    const response = await fetch('/api/analyze', { method: 'POST', body: form });
    if (response.ok) {
      const data = (await response.json()) as SemanticAnalysis;
      return { data, isMock: false };
    }
    // 404/405 menandakan route handler belum dibuat oleh Modul 2 -> pakai mock dev.
    if (response.status === 404 || response.status === 405) {
      await new Promise((r) => setTimeout(r, 350));
      return { data: buildMockSemanticAnalysis(colorAnalysis), isMock: true };
    }
    throw new Error(await parseApiError(response));
  } catch (err) {
    if (err instanceof TypeError) {
      // Network error saat route belum tersedia di dev.
      await new Promise((r) => setTimeout(r, 350));
      return { data: buildMockSemanticAnalysis(colorAnalysis), isMock: true };
    }
    throw err;
  }
}

export async function prepareVerificationWithAi(
  image: ImageData,
  mapping: ConfirmedMapping,
): Promise<{ data: VerificationQuestion[]; isMock: boolean }> {
  const blob = await prepareAiImageBlob(image);
  const form = new FormData();
  form.append('action', 'prepare');
  form.append('image', blob, 'source.png');
  form.append('mapping', JSON.stringify(mapping));

  try {
    const response = await fetch('/api/verify', { method: 'POST', body: form });
    if (response.ok) {
      const data = (await response.json()) as VerificationQuestion[];
      return { data, isMock: false };
    }
    if (response.status === 404 || response.status === 405) {
      await new Promise((r) => setTimeout(r, 350));
      return { data: buildMockQuestions(mapping), isMock: true };
    }
    throw new Error(await parseApiError(response));
  } catch (err) {
    if (err instanceof TypeError) {
      await new Promise((r) => setTimeout(r, 350));
      return { data: buildMockQuestions(mapping), isMock: true };
    }
    throw err;
  }
}

export async function evaluateVerificationWithAi(
  before: ImageData,
  after: ImageData,
  mode: SimulatedMode,
  questions: VerificationQuestion[],
): Promise<{ data: VerificationResult; isMock: boolean }> {
  const [beforeBlob, afterBlob] = await Promise.all([
    prepareAiImageBlob(before),
    prepareAiImageBlob(after),
  ]);
  const form = new FormData();
  form.append('action', 'evaluate');
  form.append('before', beforeBlob, 'before.png');
  form.append('after', afterBlob, 'after.png');
  form.append('mode', mode);
  form.append('questions', JSON.stringify(questions));

  try {
    const response = await fetch('/api/verify', { method: 'POST', body: form });
    if (response.ok) {
      const data = (await response.json()) as VerificationResult;
      return { data, isMock: false };
    }
    if (response.status === 404 || response.status === 405) {
      await new Promise((r) => setTimeout(r, 450));
      return { data: buildMockVerificationResult(mode, questions), isMock: true };
    }
    throw new Error(await parseApiError(response));
  } catch (err) {
    if (err instanceof TypeError) {
      await new Promise((r) => setTimeout(r, 450));
      return { data: buildMockVerificationResult(mode, questions), isMock: true };
    }
    throw err;
  }
}
