// Shared by every platform: what a paid, refunded or chargeback event does to purchases and access.
// Each event is claimed once by (provider, key); its writes go in one D1 batch (one transaction) with the log line.
import type { Env } from '../env.ts';
import { nowIso } from '../util.ts';
import type { PaymentAdapter, PaymentEvent } from './types.ts';

export type Outcome = 'granted' | 'revoked' | 'recorded' | 'ignored' | 'unmatched' | 'duplicate' | 'busy';

const STALE_MS = 120_000; // a claim left in 'processing' this long (crashed run) may be taken again

export async function applyEvent(env: Env, adapter: PaymentAdapter, ev: PaymentEvent): Promise<Outcome> {
  const db = env.DB;
  const now = nowIso();
  const money = ev.kind === 'paid' || ev.kind === 'refunded' || ev.kind === 'chargeback';
  const key = ev.key || `nokey:${crypto.randomUUID()}`;
  const claim = await db.prepare(
    `INSERT INTO webhook_events (id, provider, event_key, event_type, order_id, email, outcome, detail, received_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'processing', NULL, ?, ?)
     ON CONFLICT (provider, event_key) DO UPDATE SET outcome = 'processing', updated_at = excluded.updated_at
       WHERE webhook_events.outcome = 'error' OR (webhook_events.outcome = 'processing' AND webhook_events.updated_at < ?)
     RETURNING id`,
  ).bind(
    crypto.randomUUID(), ev.provider, key, ev.type, ev.orderId,
    money ? ev.email : null, now, now, new Date(Date.now() - STALE_MS).toISOString(),
  ).first<{ id: string }>();
  if (!claim) {
    // Same event already finished = duplicate (200). Still in 'processing' (another delivery is on it, or a run died
    // before finishing) = busy: the platform must retry, and the claim becomes stale after STALE_MS.
    const row = await db.prepare('SELECT outcome FROM webhook_events WHERE provider = ? AND event_key = ?')
      .bind(ev.provider, key).first<{ outcome: string }>();
    return row?.outcome === 'processing' ? 'busy' : 'duplicate';
  }
  const finish = (outcome: Outcome | 'error', detail: string | null) =>
    db.prepare('UPDATE webhook_events SET outcome = ?, detail = ?, email = COALESCE(email, ?), updated_at = ? WHERE id = ?')
      .bind(outcome, detail, money ? ev.email : null, nowIso(), claim.id);
  try {
    if (!money) {
      await finish('ignored', `event ${ev.type} changes nothing`).run();
      return 'ignored';
    }
    if (!ev.orderId) {
      await finish('ignored', 'no order id in the event').run();
      return 'ignored';
    }
    if (!ev.email && adapter.lookupBuyer) {
      const buyer = await adapter.lookupBuyer(env, ev.orderId);
      if (buyer) { ev.email = buyer.email; ev.name = ev.name ?? buyer.name; }
    }
    return ev.kind === 'paid' ? await paid(env, adapter, ev, ev.orderId, finish) : await undo(env, ev, ev.orderId, finish);
  } catch (e) {
    await finish('error', String(e instanceof Error ? e.message : e).slice(0, 300)).run();
    throw e;
  }
}

type Finish = (outcome: Outcome, detail: string | null) => D1PreparedStatement;

async function paid(env: Env, adapter: PaymentAdapter, ev: PaymentEvent, orderId: string, finish: Finish): Promise<Outcome> {
  const db = env.DB;
  const now = nowIso();
  const email = ev.email;
  if (!email) {
    await finish('unmatched', 'no buyer e-mail in the event; grant access by hand in the admin panel').run();
    return 'unmatched';
  }
  const lifetimeIds = adapter.lifetimeProducts(env);
  const isLifetime = lifetimeIds.length === 0 || (ev.productId !== null && lifetimeIds.includes(ev.productId));
  const before = await db.prepare('SELECT status FROM purchases WHERE provider = ? AND provider_order_id = ?')
    .bind(ev.provider, orderId).first<{ status: string }>();
  const outcome: Outcome = before && before.status !== 'paid' ? 'recorded' : isLifetime ? 'granted' : 'unmatched';
  const detail = outcome === 'recorded' ? `order already ${before?.status}; no access granted`
    : outcome === 'unmatched' ? `product ${ev.productId ?? '(none)'} is not set as Lifetime` : null;
  await db.batch([
    db.prepare(
      `INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT (email) DO UPDATE SET name = COALESCE(users.name, excluded.name)`,
    ).bind(crypto.randomUUID(), email, ev.name ? ev.name.slice(0, 80) : null, now),
    db.prepare(
      `INSERT INTO purchases (id, provider, provider_order_id, provider_product_id, product_code, user_id, email, status,
                              amount_cents, net_cents, currency, client_ref, paid_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, (SELECT id FROM users WHERE email = ?), ?, 'paid', ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (provider, provider_order_id) DO UPDATE SET
         provider_product_id = COALESCE(purchases.provider_product_id, excluded.provider_product_id),
         product_code = COALESCE(purchases.product_code, excluded.product_code),
         user_id = COALESCE(purchases.user_id, excluded.user_id),
         email = CASE WHEN purchases.email = '' THEN excluded.email ELSE purchases.email END,
         amount_cents = COALESCE(purchases.amount_cents, excluded.amount_cents),
         net_cents = COALESCE(purchases.net_cents, excluded.net_cents),
         currency = COALESCE(purchases.currency, excluded.currency),
         client_ref = COALESCE(purchases.client_ref, excluded.client_ref),
         paid_at = COALESCE(purchases.paid_at, excluded.paid_at),
         updated_at = excluded.updated_at`,
    ).bind(
      crypto.randomUUID(), ev.provider, orderId, ev.productId, isLifetime ? 'lifetime' : null, email, email,
      ev.amountCents, ev.netCents, ev.currency, ev.clientRef, ev.occurredAt ?? now, now, now,
    ),
    // Grant only while the order is still paid, once per purchase.
    db.prepare(
      `INSERT INTO entitlements (id, user_id, kind, source, purchase_id, granted_by, starts_at, created_at)
       SELECT ?, p.user_id, 'lifetime', 'purchase', p.id, ?, ?, ? FROM purchases p
        WHERE p.provider = ? AND p.provider_order_id = ? AND p.status = 'paid' AND p.product_code = 'lifetime'
          AND p.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM entitlements e WHERE e.purchase_id = p.id)`,
    ).bind(crypto.randomUUID(), `webhook:${ev.provider}`, now, now, ev.provider, orderId),
    finish(outcome, detail),
  ]);
  return outcome;
}

async function undo(env: Env, ev: PaymentEvent, orderId: string, finish: Finish): Promise<Outcome> {
  const db = env.DB;
  const now = nowIso();
  const status = ev.kind === 'refunded' ? 'refunded' : 'chargeback';
  const before = await db.prepare(
    `SELECT p.id, (SELECT COUNT(*) FROM entitlements e WHERE e.purchase_id = p.id AND e.revoked_at IS NULL) AS active
       FROM purchases p WHERE p.provider = ? AND p.provider_order_id = ?`,
  ).bind(ev.provider, orderId).first<{ id: string; active: number }>();
  const outcome: Outcome = before && before.active > 0 ? 'revoked' : 'recorded';
  const detail = before ? `order marked ${status}` : `order not seen before; recorded as ${status} so a late approval grants nothing`;
  await db.batch([
    // Unknown order (refund arrived first): keep a row so a later approval of it grants nothing.
    db.prepare(
      `INSERT INTO purchases (id, provider, provider_order_id, provider_product_id, product_code, user_id, email, status,
                              currency, refunded_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, NULL, (SELECT id FROM users WHERE email = ?), ?, ?, ?, ?, ?, ?)
       ON CONFLICT (provider, provider_order_id) DO UPDATE SET
         status = excluded.status,
         refunded_at = COALESCE(purchases.refunded_at, excluded.refunded_at),
         updated_at = excluded.updated_at`,
    ).bind(crypto.randomUUID(), ev.provider, orderId, ev.productId, ev.email ?? '', ev.email ?? '', status, ev.currency, ev.occurredAt ?? now, now, now),
    // Only the grant that came from this purchase; grants given by hand stay.
    db.prepare(
      `UPDATE entitlements SET revoked_at = ?, revoked_by = ?, revoke_reason = ?
        WHERE revoked_at IS NULL AND purchase_id = (SELECT id FROM purchases WHERE provider = ? AND provider_order_id = ?)`,
    ).bind(now, `webhook:${ev.provider}`, status, ev.provider, orderId),
    finish(outcome, detail),
  ]);
  return outcome;
}
