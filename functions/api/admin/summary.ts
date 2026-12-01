import { requireAdmin } from '../../_lib/account.ts';
import type { Env } from '../../_lib/env.ts';
import { json, nowIso } from '../../_lib/util.ts';

export const onRequestGet: PagesFunction<Env> = async ctx => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const now = nowIso();
  const [counts, revenue] = await ctx.env.DB.batch([
    ctx.env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM users) AS users,
              (SELECT COUNT(DISTINCT user_id) FROM entitlements
                WHERE kind = 'lifetime' AND revoked_at IS NULL AND (ends_at IS NULL OR ends_at > ?1)) AS lifetime,
              (SELECT COUNT(*) FROM purchases WHERE status = 'paid') AS paid,
              (SELECT COUNT(*) FROM purchases WHERE status = 'refunded') AS refunded,
              (SELECT COUNT(*) FROM purchases WHERE status = 'chargeback') AS chargeback,
              (SELECT MAX(received_at) FROM webhook_events) AS lastEvent`,
    ).bind(now),
    ctx.env.DB.prepare(
      `SELECT currency, SUM(amount_cents) AS cents, COUNT(*) AS count FROM purchases
        WHERE status = 'paid' AND amount_cents IS NOT NULL GROUP BY currency ORDER BY currency`,
    ),
  ]);
  const c = (counts?.results[0] ?? {}) as Record<string, unknown>;
  return json({
    users: c.users ?? 0,
    lifetime: c.lifetime ?? 0,
    sales: { paid: c.paid ?? 0, refunded: c.refunded ?? 0, chargeback: c.chargeback ?? 0 },
    revenue: revenue?.results ?? [],
    lastEvent: c.lastEvent ?? null,
  });
};
