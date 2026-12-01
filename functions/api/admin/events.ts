import { requireAdmin } from '../../_lib/account.ts';
import { limitOf } from '../../_lib/admin.ts';
import type { Env } from '../../_lib/env.ts';
import { json } from '../../_lib/util.ts';

export const onRequestGet: PagesFunction<Env> = async ctx => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const events = await ctx.env.DB.prepare(
    `SELECT id, provider, event_type AS eventType, order_id AS orderId, email, outcome, detail, received_at AS receivedAt
       FROM webhook_events ORDER BY received_at DESC LIMIT ?`,
  ).bind(limitOf(new URL(ctx.request.url))).all();
  return json({ events: events.results });
};
