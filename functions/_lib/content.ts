// Paid content from R2, only for people with access. Fixed content types: nothing from the bucket renders as a page.
import { accessOf, getUser, hasItemUnlock } from './account.ts';
import type { Env } from './env.ts';
import { fail, nowIso } from './util.ts';

export const TOOLS = new Set(['claude-code', 'cursor', 'codex', 'lovable']);
const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;

type Ctx = EventContext<Env, string, Record<string, unknown>>;
export type Part = { kind: 'code' } | { kind: 'download' } | { kind: 'prompt'; tool: string };

export async function serveItem(ctx: Ctx, slug: string, part: Part): Promise<Response> {
  if (!SLUG.test(slug) || (part.kind === 'prompt' && !TOOLS.has(part.tool))) return fail(404, 'not_found', 'Unknown item.');
  const user = await getUser(ctx);
  if (!user) return fail(401, 'signin', 'Sign in to open this item.');
  const access = await accessOf(ctx.env, user);
  if (!access.all && !(await hasItemUnlock(ctx.env, user.id, slug))) return fail(403, 'no_access', 'This item is part of the paid library.');

  const key = part.kind === 'code' ? `items/${slug}/code.txt`
    : part.kind === 'download' ? `items/${slug}/${slug}.zip`
    : `items/${slug}/prompts/${part.tool}.md`;
  const obj = await ctx.env.CONTENT.get(key);
  if (!obj) return fail(404, 'not_found', 'The package for this item is not available yet.');

  // Who opened what: basis for author payouts later and for spotting shared accounts.
  ctx.waitUntil(ctx.env.DB.prepare('INSERT INTO content_events (user_id, item_slug, what, created_at) VALUES (?, ?, ?, ?)')
    .bind(user.id, slug, part.kind === 'prompt' ? `prompt:${part.tool}` : part.kind, nowIso()).run().catch(e => console.error('content_events', e)));

  const h = new Headers({
    'content-type': part.kind === 'download' ? 'application/zip' : part.kind === 'code' ? 'text/plain; charset=utf-8' : 'text/markdown; charset=utf-8',
    'cache-control': 'private, no-store',
  });
  if (part.kind === 'download') h.set('content-disposition', `attachment; filename="${slug}.zip"`);
  return new Response(obj.body, { headers: h });
}
