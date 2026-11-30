// Opt-in live QA observer. Forwards the real request/response unchanged; never mocks or rewrites URLs.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

if (process.env.WARNA_FINAL_LIVE_APPROVED !== '1') throw new Error('Explicit live QA approval is required');
if (process.env.E2E_PROVIDER_URL || /provider-transport/.test(process.env.NODE_OPTIONS ?? '')) throw new Error('Mock transport must be disabled');
const budget = Number(process.env.WARNA_LIVE_BUDGET ?? '40');
if (!Number.isInteger(budget) || budget < 1 || budget > 40) throw new Error('Invalid live QA budget');
const ledger = resolve(process.env.WARNA_LIVE_AUDIT_DIR ?? 'docs/qa/final-live', 'model-usage.jsonl');
mkdirSync(dirname(ledger), { recursive: true });
let count = existsSync(ledger) ? readFileSync(ledger, 'utf8').split('\n').filter(Boolean)
  .map((line) => JSON.parse(line)).filter((entry) => entry.event === 'start').length : 0;
const record = (entry) => appendFileSync(ledger, `${JSON.stringify({ at: new Date().toISOString(), ...entry })}\n`);
const realFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname !== 'api.cosmosin.io') return realFetch(input, init);
  if (url.href !== 'https://api.cosmosin.io/v1/chat/completions' || count >= budget) throw new Error('Live QA budget or provider guard');
  const body = JSON.parse(init.body);
  const parts = body.messages.find((message) => message.role === 'user').content;
  const metadata = JSON.parse(parts.filter((part) => part.type === 'text')[1].text);
  const operation = metadata.analysis ? 'analyze' : metadata.mapping ? 'prepare' : 'answer';
  const number = ++count;
  record({ event: 'start', number, operation, budget, model: body.model, maxTokens: body.max_tokens,
    strict: body.response_format?.json_schema?.strict === true,
    answerKeyExposed: operation === 'answer' && JSON.stringify(body.messages).includes('expectedAnswer') });
  const started = performance.now();
  try {
    const response = await realFetch(input, init);
    const value = await response.clone().json().catch(() => null);
    const content = value?.choices?.[0]?.message?.content;
    if (typeof content === 'string') {
      const key = process.env.COSMOS_API_KEY;
      const safeContent = (key ? content.replaceAll(key, '[REDACTED]') : content).slice(0, 30_000);
      let output;
      try { output = JSON.parse(safeContent); } catch { output = { nonJsonContent: safeContent }; }
      writeFileSync(resolve(dirname(ledger), `model-response-${number}.json`), JSON.stringify(output, null, 2));
    }
    const usage = Object.fromEntries(['prompt_tokens', 'completion_tokens', 'total_tokens']
      .filter((key) => typeof value?.usage?.[key] === 'number').map((key) => [key, value.usage[key]]));
    record({ event: 'finish', number, httpStatus: response.status, latencyMs: Math.round(performance.now() - started),
      usage, finishReason: ['stop', 'length', 'content_filter', 'tool_calls'].includes(value?.choices?.[0]?.finish_reason)
        ? value.choices[0].finish_reason : null });
    return response;
  } catch (error) {
    record({ event: 'failure', number, latencyMs: Math.round(performance.now() - started), errorType: error.name,
      networkCode: typeof error.cause?.code === 'string' ? error.cause.code : null });
    throw error;
  }
};
