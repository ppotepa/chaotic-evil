// Provider registry. Interface every provider implements:
//
//   { name, model, configured: boolean, reason?: string,
//     async complete({system, user, json, maxTokens, signal}) -> {text, model} }
//
// To add a provider (opencode, claude, codex): create ruin/providers/<name>.mjs exporting a
// factory (config) => provider, import it here and call registerProvider('<name>', factory).
// A provider must honour `signal`, never retry, never log or return secrets, and throw on failure.
import { createStubProvider } from './stub.mjs';
import { createTokenHarborProvider } from './tokenharbor.mjs';
import { createOpencodeProvider } from './opencode.mjs';
import { createClaudeProvider } from './claude.mjs';
import { createCodexProvider } from './codex.mjs';
import { createLocalProvider } from './local.mjs';

const registry = new Map();

export function registerProvider(name, factory) {
  registry.set(name, factory);
}

export function providerNames() {
  return [...registry.keys()];
}

const off = (name, reason) => ({
  name, model: '', configured: false, reason,
  async complete() { throw Object.assign(new Error('provider_off'), { code: 'provider_off' }); }
});

registerProvider('off', () => off('off', 'provider_off'));
registerProvider('stub', config => createStubProvider({ text: config.stub?.text, delayMs: config.stub?.delayMs }));
registerProvider('tokenharbor', config => createTokenHarborProvider({ apiKey: config.tokenharborKey, model: config.model }));
registerProvider('opencode', createOpencodeProvider);
registerProvider('claude', createClaudeProvider);
registerProvider('codex', createCodexProvider);
registerProvider('local', config => createLocalProvider(config));

/** config.provider picks the factory. An unregistered name yields a non-configured provider. */
export function createProvider(config) {
  const factory = registry.get(config.provider);
  if (!factory) return off(config.provider, 'adapter_not_installed');
  const provider = factory(config);
  if (!provider.configured && !provider.reason) provider.reason = 'not_configured';
  return provider;
}
