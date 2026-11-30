// Test-only transport: the production SDK, prompts and route handlers still run.
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.hostname !== 'api.cosmosin.io') return originalFetch(input, init);
  if (!process.env.E2E_PROVIDER_URL) throw new Error('E2E provider transport is required');
  const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
  headers.delete('authorization');
  return originalFetch(`${process.env.E2E_PROVIDER_URL}/completions`, { ...init, headers });
};
