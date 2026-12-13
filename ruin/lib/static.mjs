// Static files from prototype/ (or RUIN_STATIC_DIR) with traversal protection, plus the
// hosted-client injection.
import { readFile, stat } from 'node:fs/promises';
import { extname, join, sep } from 'node:path';

export const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp',
  '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8'
};

export const CSP = "default-src 'none'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; " +
  "img-src 'self' data:; media-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; " +
  "base-uri 'none'; form-action 'none'";

const HOSTED_LINE = /^[ \t]*\/\/ HOSTED_MAREK[ \t]*$/m;

/** Replace the exact `// HOSTED_MAREK` line with the client source. Returns the input if absent. */
export function injectClient(source, client) {
  return HOSTED_LINE.test(source) ? source.replace(HOSTED_LINE, () => client) : source;
}

/** Map a URL pathname to a file under root, or null if it is unsafe or not a served type. */
export function resolveStatic(root, pathname) {
  let decoded;
  try { decoded = decodeURIComponent(pathname); } catch { return null; }
  if (pathname === '/') decoded = '/index.html';
  const parts = decoded.split('/').slice(1);
  if (!parts.length || parts.some(p => !p || p.startsWith('.') || /[\\:\0]/.test(p))) return null;
  if (!(extname(parts.at(-1)).toLowerCase() in TYPES)) return null;
  const file = join(root, ...parts);
  return file.startsWith(root + sep) ? file : null;
}

/** Returns {status, headers, body} for a GET/HEAD static request. */
export async function serveStatic({ root, pathname, client, injectEnabled }) {
  const file = resolveStatic(root, pathname);
  if (!file) return { status: 404 };
  try {
    if (!(await stat(file)).isFile()) return { status: 404 };
    const ext = extname(file).toLowerCase();
    let body = await readFile(file);
    if (injectEnabled && client && (ext === '.html' || ext === '.js')) {
      body = Buffer.from(injectClient(body.toString('utf8'), client));
    }
    const headers = { 'Content-Type': TYPES[ext], 'Content-Length': body.length, 'Cache-Control': 'no-cache' };
    if (ext === '.html') headers['Content-Security-Policy'] = CSP;
    return { status: 200, headers, body };
  } catch {
    return { status: 404 };
  }
}
