import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const server = fileURLToPath(new URL('../../ruin/server.mjs', import.meta.url));

/** Temp repo root with a tiny static dir, so tests never touch real .env or logs. */
export function tempRoot(files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'ruin-test-'));
  const web = join(root, 'web');
  mkdirSync(join(web, 'js'), { recursive: true });
  writeFileSync(join(web, 'index.html'), '<!doctype html><title>t</title>\n<script src="js/state.js"></script>');
  writeFileSync(join(web, 'js', 'state.js'), 'let a = 1;\n// HOSTED_MAREK\nlet b = 2;\n');
  writeFileSync(join(web, 'js', 'plain.js'), 'let c = 3;\n');
  writeFileSync(join(web, 'secret.md'), 'not served');
  writeFileSync(join(root, 'outside.txt'), 'outside');
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(root, name, '..'), { recursive: true });
    writeFileSync(join(root, name), text);
  }
  return { root, web, logs: join(root, 'logs') };
}

/** Spawn ruin/server.mjs on an ephemeral port. Resolves {base, port, stop, root, logs, output}. */
export async function start(env = {}, files) {
  const dir = tempRoot(files);
  const child = spawn(process.execPath, [server], {
    env: {
      PATH: process.env.PATH, SystemRoot: process.env.SystemRoot,
      RUIN_ROOT: dir.root, RUIN_STATIC_DIR: dir.web, RUIN_LOG: dir.logs, RUIN_PORT: '0', RUIN_NO_OPEN: '1',
      RUIN_CLIENT_FILE: join(dir.root, 'client.js'), RUIN_DATASET: '0',
      // The CLIs of the developer's machine must not show up as sources in tests.
      RUIN_CLAUDE_BIN: join(dir.root, 'no-claude'), RUIN_CODEX_BIN: join(dir.root, 'no-codex'), ...env
    },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  let output = '';
  const port = await new Promise((resolve, reject) => {
    const onData = chunk => {
      output += chunk;
      const m = /listening on http:\/\/127\.0\.0\.1:(\d+)\//.exec(output);
      if (m) resolve(Number(m[1]));
    };
    child.stdout.on('data', onData); child.stderr.on('data', chunk => { output += chunk; });
    child.on('exit', () => reject(new Error('server exited: ' + output)));
    setTimeout(() => reject(new Error('server start timeout: ' + output)), 10000);
  });
  return {
    ...dir, port, base: `http://127.0.0.1:${port}`, get output() { return output; },
    stop: () => new Promise(resolve => { child.once('exit', resolve); child.kill(); })
  };
}

export const turn = (fields = {}) => ({ actor: 'adam', region: 'PL', day: 0, message: 'co teraz?', history: [], handover: false, ...fields });

export function post(app, path, body, headers = {}) {
  return fetch(app.base + path, {
    method: 'POST', body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', Origin: app.base, ...headers }
  });
}
