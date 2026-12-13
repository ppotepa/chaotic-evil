// Codex adapter: `codex exec --ephemeral -s read-only ... -` with the prompt on stdin (the `-` argument).
// The final message is written by the CLI to last.txt in the scratch directory (-o); stdout is the fallback.
// --ignore-user-config and --ignore-rules keep the user's config and exec policy out of the call (auth still uses CODEX_HOME).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCliProvider } from './cli.mjs';

export function parseCodex({ stdout, extra }) {
  return typeof extra === 'string' && extra.trim() ? extra : stdout;
}

export function createCodexProvider(config) {
  return createCliProvider({
    name: 'codex', binary: 'codex', defaultModel: '',
    authEnv: ['CODEX_HOME', 'OPENAI_API_KEY', 'CODEX_API_KEY', 'OPENAI_BASE_URL', 'OPENAI_ORG_ID'],
    invoke: ({ model, prompt }) => ({
      stdin: prompt,
      args: ['exec', '--ephemeral', '--skip-git-repo-check', '--ignore-user-config', '--ignore-rules', '-s', 'read-only',
        '--color', 'never', '-o', 'last.txt', ...(model ? ['-m', model] : []), '-'],
      collect: dir => { try { return readFileSync(join(dir, 'last.txt'), 'utf8'); } catch { return undefined; } }
    }),
    parse: parseCodex
  }, config);
}
