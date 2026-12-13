// OpenCode adapter: `opencode run --standalone -m <model> <fixed message> -f prompt.txt`.
// The prompt goes in prompt.txt inside the scratch directory (attached with -f), never into argv.
// --standalone starts a private server, so the permission policy below (OPENCODE_CONFIG_CONTENT) really applies.
// No --auto: permissions that are not allowed are not granted. Edit, bash and web access are denied outright.
import { createCliProvider, stripAnsi } from './cli.mjs';

export const DEFAULT_MODEL = 'opencode/deepseek-v4.1-flash-free';
const MESSAGE = 'Follow the instructions in the attached file. Reply with the final answer only.';
const CONFIG = JSON.stringify({
  autoupdate: false, share: 'disabled',
  permission: { edit: 'deny', bash: 'deny', webfetch: 'deny', external_directory: 'deny', doom_loop: 'deny' }
});

/** Banner lines like `> build · deepseek-v4.1-flash-free`, footers and blank edges are dropped. */
export function parseOpencode({ stdout }) {
  const lines = stripAnsi(stdout).split('\n').filter(line => !/^\s*(?:>|\$|~|\[(?:INFO|WARN|DEBUG)\]|(?:INFO|WARN|DEBUG)\s)/.test(line) || /^\s*>\s*[{"]/.test(line));
  return lines.join('\n').trim();
}

export function createOpencodeProvider(config) {
  return createCliProvider({
    name: 'opencode', binary: 'opencode', defaultModel: DEFAULT_MODEL,
    authEnv: ['OPENCODE_API_KEY', 'OPENCODE_CONFIG_DIR', 'OPENCODE_SERVER_PASSWORD'],
    fixedEnv: { OPENCODE_CONFIG_CONTENT: CONFIG, OPENCODE_DISABLE_AUTOUPDATE: '1' },
    invoke: ({ model, prompt }) => ({
      files: { 'prompt.txt': prompt },
      args: ['run', '--standalone', '-m', model, MESSAGE, '-f', 'prompt.txt']
    }),
    parse: parseOpencode
  }, config);
}
