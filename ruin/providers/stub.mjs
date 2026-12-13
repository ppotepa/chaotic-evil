// Deterministic fake provider for tests. Returns canned text, optionally after a delay,
// and honours the abort signal like a real network call would.
export const DEFAULT_STUB_CHAT = '{"kind":"chat","reply":"hej, nie wiem :P"}';

export function createStubProvider({ text, delayMs = 0, model = 'stub-model' } = {}) {
  const calls = [];
  return {
    name: 'stub', model, configured: true, calls,
    async complete({ system, user, json, maxTokens, signal }) {
      calls.push({ system, user, json, maxTokens });
      if (delayMs > 0) {
        await new Promise((resolve, reject) => {
          const timer = setTimeout(resolve, delayMs);
          signal?.addEventListener('abort', () => {
            clearTimeout(timer);
            reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
          }, { once: true });
        });
      }
      signal?.throwIfAborted();
      return { text: text ?? (json ? DEFAULT_STUB_CHAT : 'stub'), model };
    }
  };
}
