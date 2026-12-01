// Creem (merchant of record outside Brazil, USD). Spec read on 2026-11-30 at docs.creem.io/code/webhooks:
// header creem-signature = HMAC-SHA256 (hex) of the raw body with the webhook secret. Retries keep the event id.
import { listOf } from '../env.ts';
import type { Env } from '../env.ts';
import { hmacHex, safeEqual } from '../crypto.ts';
import { normalizeEmail } from '../util.ts';
import { at, first, isObj, str, toCents, toIso } from './parse.ts';
import type { EventKind, PaymentAdapter } from './types.ts';

const BY_EVENT: Record<string, EventKind> = {
  'checkout.completed': 'paid',
  'refund.created': 'refunded',
  'dispute.created': 'chargeback',
};

export const creem: PaymentAdapter = {
  id: 'creem',
  currency: 'USD',

  async verify(raw, _url, headers, env) {
    const secret = env.CREEM_WEBHOOK_SECRET;
    if (!secret) return 'unconfigured';
    const got = (headers.get('creem-signature') ?? '').trim().toLowerCase();
    if (!/^[0-9a-f]{64}$/.test(got)) return 'bad';
    return safeEqual(got, await hmacHex('SHA-256', secret, raw)) ? 'ok' : 'bad';
  },

  parse(body) {
    if (!isObj(body)) return null;
    const type = str(first(body, 'eventType', 'event_type', 'type')) ?? '';
    const o = at(body, 'object');
    let kind: EventKind = BY_EVENT[type] ?? 'other';
    if (kind === 'paid' && (str(first(o, 'order.status')) ?? 'paid').toLowerCase() !== 'paid') kind = 'pending';
    // In refund and dispute objects the order can be an object or just its id.
    const orderId = str(first(o, 'order.id', 'transaction.order', 'checkout.order.id')) ?? str(at(o, 'order'));
    const amountPath = kind === 'refunded' ? 'refund_amount' : kind === 'chargeback' ? 'amount' : 'order.amount_paid';
    const currencyPath = kind === 'refunded' ? 'refund_currency' : kind === 'chargeback' ? 'currency' : 'order.currency';
    const eventId = str(first(body, 'id'));
    return {
      provider: 'creem',
      key: eventId ?? (orderId ? `${orderId}:${type}` : ''),
      type: type || 'unknown',
      kind,
      orderId,
      productId: str(first(o, 'product.id', 'order.product', 'checkout.product.id')) ?? str(at(o, 'product')),
      email: normalizeEmail(first(o, 'customer.email', 'checkout.customer.email', 'metadata.email')),
      name: str(first(o, 'customer.name', 'checkout.customer.name')),
      amountCents: toCents(first(o, amountPath, 'order.amount')),
      netCents: null,
      currency: str(first(o, currencyPath, 'order.currency'))?.toUpperCase() ?? null,
      occurredAt: toIso(first(body, 'created_at')),
      clientRef: str(first(o, 'metadata.user_id', 'request_id')),
    };
  },

  lifetimeProducts: (env: Env) => listOf(env.CREEM_PRODUCT_LIFETIME),

  hasCheckout: env => !!env.CREEM_CHECKOUT_URL || (!!env.CREEM_API_KEY && listOf(env.CREEM_PRODUCT_LIFETIME).length > 0),

  async checkoutUrl(env, buyer, site) {
    const product = listOf(env.CREEM_PRODUCT_LIFETIME)[0];
    // With an API key: a checkout session with the e-mail prefilled and our user id in metadata.
    if (env.CREEM_API_KEY && product) {
      try {
        const r = await fetch(`${(env.CREEM_API_URL || 'https://api.creem.io').replace(/\/+$/, '')}/v1/checkouts`, {
          method: 'POST',
          headers: { 'x-api-key': env.CREEM_API_KEY, 'content-type': 'application/json' },
          body: JSON.stringify({
            product_id: product,
            request_id: crypto.randomUUID(),
            success_url: `${site}/#/account`,
            ...(buyer && { customer: { email: buyer.email }, metadata: { user_id: buyer.id } }),
          }),
        });
        const url = str(first(await r.json(), 'checkout_url'));
        if (r.ok && url) return url;
      } catch { /* falls back to the static link */ }
    }
    if (!env.CREEM_CHECKOUT_URL) return null;
    const u = new URL(env.CREEM_CHECKOUT_URL);
    if (buyer) u.searchParams.set('metadata[user_id]', buyer.id);
    return u.toString();
  },

  price: env => env.PRICE_LIFETIME_USD || null,
};
