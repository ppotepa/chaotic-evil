import page from '../prototype/index.html';
import client from './marek.client.js';
import { dialogue } from './dialogue.mjs';

// Only this edition includes a network client. Never interpolate a binding into HTML.
const hosted = page.replace('// HOSTED_MAREK', () => client);

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/npc-dialogue') return dialogue(request, env);
    if (pathname !== '/' && pathname !== '/index.html') return new Response(null, { status: 404 });
    if (!['GET','HEAD'].includes(request.method)) return new Response(null, { status: 405 });
    const html = env.TOKENHARBOR_API_KEY && env.DIALOGUE_LIMIT ? hosted : page;
    return new Response(request.method === 'HEAD' ? null : html, {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-cache',
        'Content-Security-Policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'none'",
        'Referrer-Policy': 'no-referrer',
        'X-Content-Type-Options': 'nosniff'
      }
    });
  }
};
