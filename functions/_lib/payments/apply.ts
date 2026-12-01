// Shared by every platform: what a paid, refunded or chargeback event does to purchases and access.
// Each event is claimed once by (provider, key); its writes go in one D1 batch (one transaction) with the log line.
import type { Env } from '../env.ts';
import { F, GRACE_DAYS } from '../credits.ts';
import { nowIso } from '../util.ts';
import type { PaymentAdapter, PaymentEvent } from './types.ts';

export type Outcome = 'granted' | 'revoked' | 'recorded' | 'ignored' | 'unmatched' | 'duplicate' | 'busy';

/** Which plan a platform product is. "No list = every order is Lifetime" holds only while Lifetime is the single product:
 *  once a Builder product is set, an order must name a listed product, or a R$ 49,90 charge could become Lifetime for good. */
export const productKind = (id: string | null, lifetime: string[], builder: string[]): 'lifetime' | 'builder' | null =>
  id !== null && builder.includes(id) ? 'builder'
    : (lifetime.length === 0 && builder.length === 0) || (id !== null && lifetime.includes(id)) ? 'lifetime' : null;

/** When a Builder charge starts counting: the time it was paid, if the platform says so and it is recent (a webhook retried
 *  a day later must not move the month); a missing, future or old date (a renewal carrying the first order's date) = now. */
export const chargeStart = (occurredAt: string | null, now: string): string =>
  occurredAt && occurredAt <= now && Date.parse(now) - Date.parse(occurredAt) < 3 * 86_400_000 ? occurredAt : now;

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
  const plan = productKind(ev.productId, adapter.lifetimeProducts(env), adapter.builderProducts?.(env) ?? []);
  const startsAt = plan === 'builder' ? chargeStart(ev.occurredAt, now) : now;
  const before = await db.prepare('SELECT status FROM purchases WHERE provider = ? AND provider_order_id = ?')
    .bind(ev.provider, orderId).first<{ status: string }>();
  const outcome: Outcome = before && before.status !== 'paid' ? 'recorded' : plan ? 'granted' : 'unmatched';
  const detail = outcome === 'recorded' ? `order already ${before?.status}; no access granted`
    : outcome === 'unmatched' ? `product ${ev.productId ?? '(none)'} is not set as Lifetime or Builder` : null;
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
      crypto.randomUUID(), ev.provider, orderId, ev.productId, plan, email, email,
      ev.amountCents, ev.netCents, ev.currency, ev.clientRef, ev.occurredAt ?? now, now, now,
    ),
    // Grant only while the order is still paid, once per purchase.
    db.prepare(
      `INSERT INTO entitlements (id, user_id, kind, source, purchase_id, granted_by, starts_at, ends_at, created_at)
       SELECT ?1, p.user_id, p.product_code, 'purchase', p.id, ?2, ?3,
              CASE WHEN p.product_code = 'builder' THEN strftime(${F}, ?3, '+1 month', '+${GRACE_DAYS} days') END, ?4 FROM purchases p
        WHERE p.provider = ?5 AND p.provider_order_id = ?6 AND p.status = 'paid' AND p.product_code IN ('lifetime', 'builder')
          AND p.user_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM entitlements e WHERE e.purchase_id = p.id)`,
    ).bind(crypto.randomUUID(), `webhook:${ev.provider}`, startsAt, now, ev.provider, orderId),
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
    // A Builder charge that is taken back also takes back the items its credits unlocked: from its start until the next
    // charge started, or until its own end (grace included) when no other charge followed. Other charges keep theirs.
    db.prepare(
      `UPDATE entitlements SET revoked_at = ?1, revoked_by = ?2, revoke_reason = ?3
        WHERE kind = 'item' AND source = 'credits' AND revoked_at IS NULL
          AND EXISTS (SELECT 1 FROM entitlements b JOIN purchases p ON p.id = b.purchase_id
                       WHERE p.provider = ?4 AND p.provider_order_id = ?5 AND b.kind = 'builder' AND b.user_id = entitlements.user_id
                         AND entitlements.created_at >= b.starts_at
                         AND entitlements.created_at < COALESCE((SELECT MIN(n.starts_at) FROM entitlements n WHERE n.user_id = b.user_id
                               AND n.kind = 'builder' AND n.revoked_at IS NULL AND n.starts_at > b.starts_at), b.ends_at))`,
    ).bind(now, `webhook:${ev.provider}`, status, ev.provider, orderId),
    finish(outcome, detail),
  ]);
  return outcome;
}
