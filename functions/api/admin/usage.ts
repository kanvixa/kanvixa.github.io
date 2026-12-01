import { requireAdmin } from '../../_lib/account.ts';
import { limitOf } from '../../_lib/admin.ts';
import type { Env } from '../../_lib/env.ts';
import { json } from '../../_lib/util.ts';

// Per account: how much paid content it opened, copied and downloaded, and whether one of its purchases was refunded.
// The evidence when someone takes everything and asks for the money back.
export const onRequestGet: PagesFunction<Env> = async ctx => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const usage = await ctx.env.DB.prepare(
    `SELECT u.email, COUNT(DISTINCT c.item_slug) AS items, SUM(c.what = 'code') AS codes, SUM(c.what LIKE 'prompt:%') AS prompts,
            SUM(c.what = 'download') AS downloads, MIN(c.created_at) AS firstAt, MAX(c.created_at) AS lastAt,
            EXISTS (SELECT 1 FROM purchases p WHERE p.user_id = u.id AND p.status IN ('refunded', 'chargeback')) AS refunded
       FROM content_events c JOIN users u ON u.id = c.user_id
      GROUP BY c.user_id ORDER BY lastAt DESC LIMIT ?`,
  ).bind(limitOf(new URL(ctx.request.url))).all();
  return json({ usage: usage.results });
};
