// Token Harbor chat/completions adapter. Free route only: one model, no retry, no fallback model.
export const ENDPOINT = 'https://tokenharbor.ai/v1/chat/completions';
export const DEFAULT_MODEL = 'deepseek-v4.1-flash:free';

export class ProviderError extends Error {
  constructor(code, message = code) { super(message); this.name = 'ProviderError'; this.code = code; }
}

export function createTokenHarborProvider({ apiKey, model } = {}) {
  const used = model || DEFAULT_MODEL;
  return {
    name: 'tokenharbor', model: used, configured: Boolean(apiKey),
    async complete({ system, user, json = false, maxTokens = 160, signal }) {
      if (!apiKey) throw new ProviderError('not_configured');
      const body = {
        model: used, store: false, max_tokens: maxTokens, thinking: { type: 'disabled' },
        messages: [{ role: 'system', content: system }, { role: 'user', content: user }]
      };
      if (json) body.response_format = { type: 'json_object' };
      let upstream;
      try {
        upstream = await fetch(ENDPOINT, {
          method: 'POST', redirect: 'manual', signal,
          headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
      } catch (error) {
        if (error?.name === 'AbortError') throw error;
        throw new ProviderError('network');
      }
      // Upstream error text is never forwarded: it could echo request details.
      if (!upstream.ok) throw new ProviderError('http_' + upstream.status);
      const data = await upstream.json();
      const choice = data?.choices?.[0];
      if (choice?.finish_reason !== 'stop' || choice.message?.role !== 'assistant' ||
          typeof choice.message.content !== 'string' || choice.message.tool_calls?.length) {
        throw new ProviderError('bad_response');
      }
      return { text: choice.message.content, model: used };
    }
  };
}
