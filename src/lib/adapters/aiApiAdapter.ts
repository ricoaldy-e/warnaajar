import { z } from 'zod';
import type { AnalysisContext, ColorAnalysisResult, ConfirmedMapping, SimulatedMode, VerificationQuestion } from '@/types';
import { semanticAnalysisSchemaFor } from '@/modules/ai-analysis/schemas';
import { verificationQuestionsSchema, verificationResultSchemaFor } from '@/modules/verification/schemas';
import { prepareAiImageBlob } from '@/lib/canvas';

async function post<T>(url: string, form: FormData, schema: z.ZodType<T>) {
  const response = await fetch(url, { method: 'POST', body: form });
  if (!response.ok) {
    const error = z.object({ error: z.object({ code: z.string(), message: z.string() }) })
      .safeParse(await response.json().catch(() => null));
    throw new Error(error.success ? `${error.data.error.code}: ${error.data.error.message}` : `Permintaan gagal (HTTP ${response.status}). Silakan coba lagi.`);
  }
  const result = schema.safeParse(await response.json());
  if (!result.success) throw new Error('Respons layanan AI tidak valid. Silakan coba lagi.');
  return { data: result.data };
}

export async function analyzeWithAi(image: ImageData, analysis: ColorAnalysisResult, context?: AnalysisContext) {
  const form = new FormData();
  form.append('image', await prepareAiImageBlob(image), 'source.png');
  form.append('analysis', JSON.stringify(analysis));
  if (context && (context.subject || context.grade)) form.append('context', JSON.stringify(context));
  return post('/api/analyze', form, semanticAnalysisSchemaFor(analysis.colors));
}

export async function prepareVerificationWithAi(image: ImageData, mapping: ConfirmedMapping) {
  const form = new FormData();
  form.append('action', 'prepare');
  form.append('image', await prepareAiImageBlob(image), 'source.png');
  form.append('mapping', JSON.stringify(mapping));
  return post('/api/verify', form, verificationQuestionsSchema);
}

export async function evaluateVerificationWithAi(before: ImageData, after: ImageData, mode: SimulatedMode, questions: VerificationQuestion[]) {
  const form = new FormData();
  form.append('action', 'evaluate');
  form.append('before', await prepareAiImageBlob(before), 'before.png');
  form.append('after', await prepareAiImageBlob(after), 'after.png');
  form.append('mode', mode);
  form.append('questions', JSON.stringify(questions));
  return post('/api/verify', form, verificationResultSchemaFor(mode, questions));
}
