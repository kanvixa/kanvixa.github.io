// Runs before every /api/* function: origin check for writes, JSON for unknown routes, one error answer for crashes.
// Also the clock of the Meta outbox: Pages Functions have no cron, so each request may send a few waiting events after its answer.
import type { Env } from '../_lib/env.ts';
import { drainSoon } from '../_lib/meta.ts';
import { fail } from '../_lib/util.ts';

const WRITES = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export const onRequest: PagesFunction<Env> = async ctx => {
  const { request } = ctx;
  const url = new URL(request.url);
  // Browsers always send Origin on these methods; a different or missing one means another site (or a script) is calling.
  if (WRITES.has(request.method) && !url.pathname.startsWith('/api/webhooks/') && request.headers.get('origin') !== url.origin) {
    return fail(403, 'origin', 'Request blocked: unexpected origin.');
  }
  // At most once every 30 seconds per isolate, up to 5 events, in waitUntil: the answer never waits for it.
  const drain = drainSoon(ctx.env);
  if (drain) ctx.waitUntil(drain);
  try {
    const res = await ctx.next();
    // No function for this path or method: Pages falls back to the storefront page. Answer JSON instead.
    if ((res.headers.get('content-type') ?? '').includes('text/html')) return fail(404, 'not_found', 'Unknown API route.');
    const out = new Response(res.body, res);
    out.headers.set('x-content-type-options', 'nosniff');
    out.headers.set('referrer-policy', 'same-origin');
    return out;
  } catch (e) {
    console.error('api error', request.method, url.pathname, e instanceof Error ? e.stack : e);
    return fail(500, 'server_error', 'Something went wrong. Try again in a few minutes.');
  }
};
