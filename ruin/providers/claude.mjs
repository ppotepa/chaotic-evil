// Claude Code adapter: `claude -p --output-format json --no-session-persistence --tools "" ...`.
// The prompt goes through stdin. No built-in tools, no MCP, no hooks, plugins or CLAUDE.md (--safe-mode),
// anything that would ask for permission is denied. Final text is the `result` field of the JSON result.
import { createCliProvider } from './cli.mjs';

const SYSTEM = 'You are a text generator inside a game server. Use no tools. Reply with the final answer only.';

/** stdout is one JSON object {type:"result", result, is_error} (or an array of events ending in one). */
export function parseClaude({ stdout }) {
  let data;
  try { data = JSON.parse(stdout); } catch { return stdout; }
  const result = Array.isArray(data) ? [...data].reverse().find(item => item?.type === 'result') : data;
  if (!result || result.is_error === true || typeof result.result !== 'string') {
    throw Object.assign(new Error('cli_failed'), { name: 'CliError', code: 'cli_failed' });
  }
  return result.result;
}

export function createClaudeProvider(config) {
  return createCliProvider({
    name: 'claude', binary: 'claude', defaultModel: '',
    authEnv: ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_BASE_URL', 'CLAUDE_CODE_OAUTH_TOKEN', 'CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_GIT_BASH_PATH'],
    fixedEnv: { DISABLE_AUTOUPDATER: '1' },
    invoke: ({ model, prompt }) => ({
      stdin: prompt,
      args: ['-p', '--output-format', 'json', '--no-session-persistence', '--tools', '', '--safe-mode', '--strict-mcp-config',
        '--disable-slash-commands', '--permission-mode', 'dontAsk', '--system-prompt', SYSTEM, ...(model ? ['--model', model] : [])]
    }),
    parse: parseClaude
  }, config);
}
