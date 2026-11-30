// @vitest-environment node
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { afterEach, expect, it } from 'vitest';

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) {
    if (dirname(resolve(root)) !== resolve(tmpdir()) || !basename(root).startsWith('warna-live-observer-test-')) throw new Error('Unsafe test cleanup path');
    rmSync(root, { recursive: true, force: true });
  }
});
function run(seed = 0, budget = '40') {
  const root = mkdtempSync(join(tmpdir(), 'warna-live-observer-test-')); roots.push(root);
  const ledger = join(root, 'docs/qa/final-live/model-usage.jsonl');
  mkdirSync(join(root, 'docs/qa/final-live'), { recursive: true });
  writeFileSync(ledger, Array.from({ length: seed }, (_, number) => JSON.stringify({ event: 'start', number })).join('\n') + (seed ? '\n' : ''));
  const observer = new URL('./final-live-observer.mjs', import.meta.url).href;
  const output = execFileSync(process.execPath, ['--input-type=module', '-e', `
    let dispatched = 0;
    const init = { body: JSON.stringify({ model: 'deepseek-v4.1-flash', max_tokens: 2048,
      response_format: { json_schema: { strict: true } }, messages: [{ role: 'user', content: [
        {type:'text',text:'task'}, {type:'text',text:JSON.stringify({ questions:[{id:'q1',question:'test'}] })}
      ] }] }), headers: { authorization: 'Bearer synthetic-test-sentinel' } };
    globalThis.fetch = async (url, forwarded) => {
      if (url !== 'https://api.cosmosin.io/v1/chat/completions' || forwarded !== init) throw new Error('Request changed');
      dispatched++;
      return Response.json({ usage: {prompt_tokens: 7, completion_tokens: 3, total_tokens: 10},
        choices:[{finish_reason:'stop', message:{content:JSON.stringify({note:'synthetic-test-sentinel'})}}] });
    };
    await import(${JSON.stringify(observer)});
    let blocked = false;
    try { await fetch('https://api.cosmosin.io/v1/chat/completions', init); } catch { blocked = true; }
    console.log(JSON.stringify({ dispatched, blocked }));
  `], { cwd: root, encoding: 'utf8', env: { SystemRoot: process.env.SystemRoot ?? '', NODE_ENV: 'test', WARNA_FINAL_LIVE_APPROVED: '1', WARNA_LIVE_BUDGET: budget, COSMOS_API_KEY: 'synthetic-test-sentinel' } });
  return { result: JSON.parse(output), ledger: readFileSync(ledger, 'utf8'),
    diagnostic: seed ? '' : readFileSync(join(root, 'docs/qa/final-live/model-response-1.json'), 'utf8') };
}

it('forwards the real request unchanged and records only safe usage metadata', () => {
  const { result, ledger, diagnostic } = run();
  expect(result).toEqual({ dispatched: 1, blocked: false });
  expect(ledger).toContain('"total_tokens":10');
  expect(ledger).not.toContain('synthetic-test-sentinel');
  expect(ledger).not.toContain('authorization');
  expect(diagnostic).not.toContain('synthetic-test-sentinel');
  expect(diagnostic).toContain('[REDACTED]');
});

it('blocks attempt 41 before network dispatch, including after a process restart', () => {
  const { result, ledger } = run(40);
  expect(result).toEqual({ dispatched: 0, blocked: true });
  expect(ledger.trim().split('\n')).toHaveLength(40);
});

it('enforces the separate 16-call question-quality budget before dispatch', () => {
  const { result, ledger } = run(16, '16');
  expect(result).toEqual({ dispatched: 0, blocked: true });
  expect(ledger.trim().split('\n')).toHaveLength(16);
});
