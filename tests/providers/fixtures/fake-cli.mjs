// Fake opencode/claude/codex for tests. Usage: node fake-cli.mjs <provider> <scenario> <recordDir> ...real argv
// Records argv, cwd, directory listing, environment and stdin to <recordDir>/record.json, then behaves per scenario.
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const [provider, scenario, recordDir, ...argv] = process.argv.slice(2);
const here = dirname(fileURLToPath(import.meta.url));
const fixture = name => readFileSync(join(here, name), 'utf8');
const stdin = await new Promise(resolve => {
  const chunks = []; process.stdin.on('data', c => chunks.push(c)); process.stdin.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
});
const cwd = process.cwd();
const listing = readdirSync(cwd);
const promptFile = listing.includes('prompt.txt') ? readFileSync(join(cwd, 'prompt.txt'), 'utf8') : null;
writeFileSync(join(recordDir, 'record.json'), JSON.stringify({ provider, argv, cwd, listing, env: process.env, stdin, promptFile }));

const json = /JSON object/.test(stdin + (promptFile ?? ''));
const body = {
  opencode: json ? fixture('opencode-json.txt') : fixture('opencode-text.txt'),
  claude: fixture('claude-result.json'),
  codex: fixture('codex-stdout.txt')
}[provider];
const reply = scenario === 'plain-json' ? '{"kind":"chat","reply":"hej, nie wiem :P"}' : null;

if (scenario === 'fail') { process.stderr.write('fatal: something went wrong\n'); process.exit(3); }
if (scenario === 'hang') setInterval(() => {}, 1000);
else if (scenario === 'child') {
  const child = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { stdio: 'ignore' });
  writeFileSync(join(recordDir, 'child.pid'), String(child.pid));
  setInterval(() => {}, 1000);
} else if (scenario === 'huge') {
  process.stdout.write('x'.repeat(2 * 1024 * 1024));
  setInterval(() => {}, 1000);
} else {
  if (scenario === 'chatter') process.stderr.write('warn: update available\nINFO telemetry\n');
  const prose = scenario === 'prose';
  if (provider === 'codex') writeFileSync(join(cwd, 'last.txt'), json && !prose ? '{"kind":"chat","reply":"hej, nie wiem :P"}\n' : fixture('codex-last.txt'));
  if (prose && provider === 'claude') { process.stdout.write(JSON.stringify({ type: 'result', is_error: false, result: 'just words, no object' })); process.exit(0); }
  if (prose && provider === 'opencode') { process.stdout.write(fixture('opencode-text.txt')); process.exit(0); }
  if (scenario === 'claude-error') process.stdout.write(fixture('claude-error.json'));
  else process.stdout.write(reply ?? body);
  process.exit(0);
}
