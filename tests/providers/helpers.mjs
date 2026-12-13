import { mkdtempSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const fake = fileURLToPath(new URL('./fixtures/fake-cli.mjs', import.meta.url));

/** Generates a wrapper (.cmd on Windows, .sh elsewhere) that runs the fake CLI. Returns {bin, dir, record(), pidOfChild()}. */
export function makeFake(provider, scenario = 'ok') {
  const dir = mkdtempSync(join(tmpdir(), 'ruin-fake-'));
  let bin;
  if (process.platform === 'win32') {
    bin = join(dir, provider + '.cmd');
    writeFileSync(bin, `@echo off\r\n"${process.execPath}" "${fake}" ${provider} ${scenario} "${dir}" %*\r\n`);
  } else {
    bin = join(dir, provider + '.sh');
    writeFileSync(bin, `#!/bin/sh\nexec "${process.execPath}" "${fake}" ${provider} ${scenario} "${dir}" "$@"\n`, { mode: 0o755 });
  }
  return {
    bin, dir,
    record: () => JSON.parse(readFileSync(join(dir, 'record.json'), 'utf8')),
    childPid: () => existsSync(join(dir, 'child.pid')) ? Number(readFileSync(join(dir, 'child.pid'), 'utf8')) : null
  };
}

export const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
export async function waitFor(fn, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const value = fn(); if (value) return value; await sleep(50); }
  return fn();
}
