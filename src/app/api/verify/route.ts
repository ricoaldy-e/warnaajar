import { errorResponse, parseVerifyRequest } from '@/modules/ai-analysis/http';
import { prepareQuestions } from '@/modules/verification/prepare';
import { evaluateQuestions } from '@/modules/verification/evaluate';

// Batas fungsi serverless; harus di atas COSMOS_TIMEOUT_MS (45 detik).
export const maxDuration = 60;

export async function POST(request: Request): Promise<Response> {
  try {
    const input = await parseVerifyRequest(request);
    if (input.action === 'evaluate') return Response.json(await evaluateQuestions(input, request.signal));
    return Response.json(await prepareQuestions(input, request.signal));
  } catch (error: unknown) {
    return errorResponse(error);
  }
}
