// Paid content from R2, only for people with access. Fixed content types: nothing from the bucket renders as a page.
import { accessOf, getUser, hasItemUnlock } from './account.ts';
import type { Env } from './env.ts';
import { fail, nowIso, siteUrl } from './util.ts';
import { addFile, licenseText } from './zipstamp.ts';

export const TOOLS = new Set(['claude-code', 'cursor', 'codex', 'lovable']);
const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;

type Ctx = EventContext<Env, string, Record<string, unknown>>;
export type Part = { kind: 'code' } | { kind: 'download' } | { kind: 'prompt'; tool: string };

/** The refund window: a buyer can take the money back for 7 days, so for those days the library opens a few items a day,
 *  not everything at once. Items already opened that day stay open. Admins and hand-granted access are never limited. */
export const EARLY_DAYS = 7;
export const earlyLimit = (env: Pick<Env, 'EARLY_DAILY_ITEMS'>): number => {
  const raw = (env.EARLY_DAILY_ITEMS ?? '').trim().toLowerCase();
  if (raw === 'off') return 0;
  const n = Number.parseInt(raw, 10);
  return Number.isFinite(n) && n >= 0 ? n : 10;
};
export const earlyBlocked = (boughtAt: string | null, otherItemsToday: number, limit: number, now = Date.now()): boolean =>
  limit > 0 && !!boughtAt && now - Date.parse(boughtAt) < EARLY_DAYS * 86400000 && otherItemsToday >= limit;

export async function serveItem(ctx: Ctx, slug: string, part: Part): Promise<Response> {
  if (!SLUG.test(slug) || (part.kind === 'prompt' && !TOOLS.has(part.tool))) return fail(404, 'not_found', 'Unknown item.');
  const user = await getUser(ctx);
  if (!user) return fail(401, 'signin', 'Sign in to open this item.');
  const access = await accessOf(ctx.env, user);
  if (!access.all) {
    // Unlocked with Builder credits: the prompts, for good. Code and package stay with Lifetime.
    if (!(await hasItemUnlock(ctx.env, user.id, slug))) return fail(403, 'no_access', 'This item is part of the paid library.');
    if (part.kind !== 'prompt') return fail(403, 'lifetime_only', 'The source code and the package come with Lifetime.');
  }

  const limit = earlyLimit(ctx.env);
  if (limit && access.all && !access.admin) {
    // ponytail: the count reads rows written by waitUntil, so a burst of parallel requests can pass a few over the limit.
    const row = await ctx.env.DB.prepare(
      `SELECT (SELECT MIN(starts_at) FROM entitlements WHERE user_id = ?1 AND kind = 'lifetime' AND revoked_at IS NULL
                  AND NOT EXISTS (SELECT 1 FROM entitlements WHERE user_id = ?1 AND kind = 'lifetime' AND source <> 'purchase' AND revoked_at IS NULL)) AS boughtAt,
              (SELECT COUNT(DISTINCT item_slug) FROM content_events WHERE user_id = ?1 AND created_at > ?2 AND item_slug <> ?3) AS others`,
    ).bind(user.id, new Date(Date.now() - 86400000).toISOString(), slug).first<{ boughtAt: string | null; others: number }>().catch(e => (console.error('early_limit', e), null)); // a soft limit never blocks delivery
    if (row && earlyBlocked(row.boughtAt, row.others, limit)) return fail(429, 'daily_limit', 'Daily limit of items reached. Try again tomorrow.');
  }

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
  if (part.kind !== 'download') return new Response(obj.body, { headers: h });
  h.set('content-disposition', `attachment; filename="${slug}.zip"`);
  // Each download carries a license file with the number of the purchase, so a leaked pack can be traced to an order.
  // The number is the order, never the person. If stamping fails the plain pack is served: a download is never blocked by this.
  const bytes = new Uint8Array(await obj.arrayBuffer());
  try {
    const order = await ctx.env.DB.prepare("SELECT provider, provider_order_id FROM purchases WHERE user_id = ? AND status = 'paid' ORDER BY paid_at DESC LIMIT 1")
      .bind(user.id).first<{ provider: string; provider_order_id: string }>();
    const number = order ? `${order.provider}-${order.provider_order_id}` : `account-${user.id.slice(0, 8)}`;
    return new Response(addFile(bytes, `${slug}/LICENSE.txt`, licenseText(slug, number, nowIso().slice(0, 10), siteUrl(ctx.env, ctx.request))), { headers: h });
  } catch (e) {
    console.error('license_stamp', e);
    return new Response(bytes, { headers: h });
  }
}
