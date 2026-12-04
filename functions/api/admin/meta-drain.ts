// Sends what is waiting in the Meta outbox now (up to 50 events) instead of waiting for the next requests to do it.
import { requireAdmin } from '../../_lib/account.ts';
import type { Env } from '../../_lib/env.ts';
import { drain } from '../../_lib/meta.ts';
import { json } from '../../_lib/util.ts';

export const onRequestPost: PagesFunction<Env> = async ctx => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const processed = await drain(ctx.env, 50);
  const rows = await ctx.env.DB.prepare('SELECT status, COUNT(*) AS n FROM meta_events GROUP BY status').all<{ status: string; n: number }>();
  const counts: Record<string, number> = { pending: 0, sent: 0, failed: 0, dropped: 0 };
  for (const r of rows.results) counts[r.status] = r.n;
  return json({ ok: true, configured: !!ctx.env.META_CAPI_TOKEN, processed, counts });
};
