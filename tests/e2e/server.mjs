import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';

const palette = ['#45934F', '#CD4949', '#4169E1', '#E4C34D', '#9C27B0'];
const labels = ['Apel', 'Jeruk', 'Anggur', 'Pisang', 'Manggis'];
let settings = {};
let calls = [];
let held = [];
const reply = (res, value, status = 200) => {
  res.writeHead(status, { 'content-type': 'application/json' });
  res.end(JSON.stringify(value));
};
const server = createServer(async (req, res) => {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  if (req.url === '/control') {
    const control = JSON.parse(raw || '{}');
    if (control.reset) { calls = []; settings = {}; }
    Object.assign(settings, control);
    if (control.release) { held.forEach((release) => release()); held = []; }
    return reply(res, { calls });
  }
  if (req.url === '/state') return reply(res, { calls, held: held.length });
  if (req.url !== '/completions') return reply(res, {}, 404);
  const body = JSON.parse(raw);
  const user = body.messages.find((message) => message.role === 'user').content;
  const text = user.filter((part) => part.type === 'text').map((part) => part.text);
  const metadata = JSON.parse(text[1]);
  const operation = metadata.analysis ? 'analyze' : metadata.mapping ? 'prepare' : 'answer';
  const answerIndex = calls.filter((call) => call.operation === 'answer').length;
  const images = user.filter((part) => part.type === 'image_url').map((part) =>
    createHash('sha256').update(Buffer.from(part.image_url.url.split(',')[1], 'base64')).digest('hex'));
  calls.push({ operation, metadata, images, model: body.model, max_tokens: body.max_tokens,
    strict: body.response_format.json_schema.strict,
    keyLeaked: operation === 'answer' && JSON.stringify(body.messages).includes('expectedAnswer') });
  if (settings.hold === operation) await new Promise((resolve) => held.push(resolve));
  if (operation === 'analyze' && settings.failAnalyze) return reply(res, { error: { message: 'Synthetic analyze failure' } }, 500);
  if (operation === 'answer' && settings.failAnswerPair === Math.floor(answerIndex / 2)) {
    return reply(res, { error: { message: 'Synthetic provider failure', type: 'server_error' } }, 500);
  }
  let output;
  if (operation === 'analyze') {
    output = { visualType: settings.visualType ?? 'bar', dataType: settings.ordinal ? 'ordinal' : 'categorical',
      categories: metadata.analysis.colors.map(({ id, hex }) => {
        const index = (settings.palette ?? palette).indexOf(hex.toUpperCase());
        return { colorId: id, label: index >= 0 ? (settings.labels ?? (settings.ordinal ? ['Rendah', 'Sedang', 'Tinggi', 'Sangat tinggi', 'Ekstrem'] : labels))[index] : null, included: index >= 0,
          order: index >= 0 && settings.ordinal ? index + 1 : null,
          suggestedPattern: index >= 0 ? ['diagonal', 'dots', 'horizontal', 'crosshatch'][index % 4] : null };
      }), explanation: 'Fixture sintetis QA; pemetaan berdasarkan ground truth.', warnings: [] };
  } else if (operation === 'prepare') {
    output = { status: 'ok', questions: [
      { question: 'Batang mana mewakili Apel?', expectedAnswer: 'A' },
      { question: 'Batang mana mewakili Jeruk?', expectedAnswer: 'B' },
    ] };
  } else {
    output = { answers: metadata.questions.map(({ id }, index) => ({ id,
      answer: answerIndex % 2 === 0 ? null : ['A', 'B'][index] })) };
  }
  reply(res, { id: 'e2e-completion', object: 'chat.completion', created: 0, model: body.model,
    choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: JSON.stringify(output) } }],
    usage: { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 } });
});
server.listen(4319, '127.0.0.1', () => {
  const child = spawn(process.execPath, ['node_modules/next/dist/bin/next', 'start', '-p', '3100'], {
    stdio: 'inherit', windowsHide: true,
    env: { ...process.env, COSMOS_API_KEY: 'e2e-not-a-secret', COSMOS_BASE_URL: 'https://api.cosmosin.io/v1',
      COSMOS_MODEL: 'deepseek-v4.1-flash', E2E_PROVIDER_URL: 'http://127.0.0.1:4319',
      NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --import=${new URL('./provider-transport.mjs', import.meta.url).href}` },
  });
  child.on('exit', (code) => { server.close(); process.exit(code ?? 0); });
  for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => { child.kill(); server.close(); });
});
