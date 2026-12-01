import { requireAdmin } from '../../_lib/account.ts';
import { limitOf } from '../../_lib/admin.ts';
import type { Env } from '../../_lib/env.ts';
import { json } from '../../_lib/util.ts';

export const onRequestGet: PagesFunction<Env> = async ctx => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const sales = await ctx.env.DB.prepare(
    `SELECT id, provider, provider_order_id AS orderId, product_code AS productCode, email, status, amount_cents AS amountCents,
            net_cents AS netCents, currency, paid_at AS paidAt, refunded_at AS refundedAt
       FROM purchases ORDER BY created_at DESC LIMIT ?`,
  ).bind(limitOf(new URL(ctx.request.url))).all();
  return json({ sales: sales.results });
};
