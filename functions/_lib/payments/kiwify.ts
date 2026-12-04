// Kiwify (Brazil: Pix and card). Spec read on 2026-11-30 at docs.kiwify.com.br/api-reference/webhooks/receiving:
// signature = HMAC-SHA1 (lower-case hex) of the raw body with the webhook token, sent as ?signature= on the URL.
// Customer, Product and Commissions are not in the public examples, so several field names are accepted for each.
import { listOf } from '../env.ts';
import type { Env } from '../env.ts';
import { hmacHex, safeEqual } from '../crypto.ts';
import { normalizeEmail } from '../util.ts';
import { first, isObj, str, toCents, toIso } from './parse.ts';
import type { Buyer, EventKind, PaymentAdapter } from './types.ts';

const BY_EVENT: Record<string, EventKind> = {
  order_approved: 'paid',
  subscription_renewed: 'paid', // comes with order_approved for the same order; whichever arrives first grants, the other changes nothing
  order_refunded: 'refunded',
  chargeback: 'chargeback',
  pix_created: 'pending',
  billet_created: 'pending',
  order_rejected: 'rejected',
};
const BY_STATUS: Record<string, EventKind> = {
  paid: 'paid',
  approved: 'paid',
  refunded: 'refunded',
  chargedback: 'chargeback',
  chargeback: 'chargeback',
  waiting_payment: 'pending',
  refused: 'rejected',
};

const API = 'https://public-api.kiwify.com/v1';

// Prefill documented by Kiwify (ajuda.kiwify.com.br, "preencher os campos do checkout pela URL"); sck comes back as tracking.
function prefill(checkout: string, buyer: Buyer | null): string {
  const u = new URL(checkout);
  if (buyer) {
    u.searchParams.set('email', buyer.email);
    if (buyer.name) u.searchParams.set('name', buyer.name);
    u.searchParams.set('sck', buyer.id);
  }
  return u.toString();
}

export const kiwify: PaymentAdapter = {
  id: 'kiwify',
  currency: 'BRL',

  async verify(raw, url, _headers, env) {
    // Two names so the token can be rotated without losing a sale: during the switch both are accepted, then the old one is removed.
    const tokens = [env.KIWIFY_WEBHOOK_TOKEN, env.KIWIFY_WEBHOOK_TOKEN_NEXT].filter((t): t is string => !!t);
    if (!tokens.length) return 'unconfigured';
    const got = (url.searchParams.get('signature') ?? '').trim().toLowerCase();
    if (!/^[0-9a-f]{40}$/.test(got)) return 'bad';
    let ok = false; // every token is checked, so the time taken does not tell which one matched
    for (const t of tokens) if (safeEqual(got, await hmacHex('SHA-1', t, raw))) ok = true;
    return ok ? 'ok' : 'bad';
  },

  parse(body) {
    if (!isObj(body)) return null;
    const type = str(first(body, 'webhook_event_type')) ?? '';
    const status = (str(first(body, 'order_status')) ?? '').toLowerCase();
    // The event name decides; order_status only when the name is missing. Unknown names (subscription_canceled,
    // subscription_late, abandoned cart) change nothing, even when their order_status says paid: a Builder charge is
    // valid for its own month, so a cancellation needs no action and a refund arrives as order_refunded.
    const kind: EventKind = type ? (BY_EVENT[type] ?? 'other') : (BY_STATUS[status] ?? 'other');
    const orderId = str(first(body, 'order_id', 'order_ref'));
    const undo = kind === 'refunded' || kind === 'chargeback';
    return {
      provider: 'kiwify',
      key: orderId ? `${orderId}:${type || status || 'event'}` : '',
      type: type || status || 'unknown',
      kind,
      orderId,
      productId: str(first(body, 'Product.product_id', 'Product.id', 'product.product_id', 'product.id', 'product_id')),
      email: normalizeEmail(first(body, 'Customer.email', 'customer.email', 'Customer.Email', 'email')),
      name: str(first(body, 'Customer.full_name', 'Customer.name', 'customer.full_name', 'customer.name', 'Customer.first_name')),
      amountCents: toCents(first(body, 'Commissions.charge_amount', 'payment.charge_amount', 'charge_amount', 'Commissions.product_base_price')),
      netCents: toCents(first(body, 'Commissions.my_commission', 'Commissions.settlement_amount', 'payment.settlement_amount')),
      currency: (str(first(body, 'Commissions.currency', 'Commissions.charge_currency', 'charge_currency', 'currency')) ?? 'BRL').toUpperCase(),
      occurredAt: toIso(first(body, ...(undo ? ['refunded_at', 'updated_at'] : ['approved_date', 'updated_at']), 'created_at')),
      clientRef: str(first(body, 'TrackingParameters.sck', 'tracking.sck')),
    };
  },

  lifetimeProducts: (env: Env) => listOf(env.KIWIFY_PRODUCT_LIFETIME),

  builderProducts: (env: Env) => listOf(env.KIWIFY_PRODUCT_BUILDER),

  builderCheckout(env, buyer) {
    // Both settings or nothing: without the product id a Builder charge would not be told apart from Lifetime.
    if (!env.KIWIFY_CHECKOUT_URL_BUILDER || !listOf(env.KIWIFY_PRODUCT_BUILDER).length) return null;
    return { url: prefill(env.KIWIFY_CHECKOUT_URL_BUILDER, buyer), price: env.PRICE_BUILDER_BRL || null };
  },

  hasCheckout: env => !!env.KIWIFY_CHECKOUT_URL,

  async checkoutUrl(env, buyer) {
    return env.KIWIFY_CHECKOUT_URL ? prefill(env.KIWIFY_CHECKOUT_URL, buyer) : null;
  },

  price: env => env.PRICE_LIFETIME_BRL || null,

  // Optional: with API keys set, a callback without e-mail is completed from GET /sales/{id}.
  // null = the sale has no e-mail (or the keys are wrong: 4xx). Network errors, timeouts and 5xx THROW, so the event is
  // logged as error, answered 500 and retried by Kiwify instead of ending as a permanent "unmatched".
  async lookupBuyer(env, orderId) {
    if (!env.KIWIFY_CLIENT_ID || !env.KIWIFY_CLIENT_SECRET || !env.KIWIFY_ACCOUNT_ID) return null;
    const auth = await fetch(`${API}/oauth/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: env.KIWIFY_CLIENT_ID, client_secret: env.KIWIFY_CLIENT_SECRET }),
      signal: AbortSignal.timeout(8000),
    });
    if (auth.status >= 500 || auth.status === 429) throw new Error(`kiwify token endpoint ${auth.status}`);
    const token = auth.ok ? str(first(await auth.json(), 'access_token')) : null;
    if (!token) return null;
    const sale = await fetch(`${API}/sales/${encodeURIComponent(orderId)}`, {
      headers: { authorization: `Bearer ${token}`, 'x-kiwify-account-id': env.KIWIFY_ACCOUNT_ID },
      signal: AbortSignal.timeout(8000),
    });
    if (sale.status >= 500 || sale.status === 429) throw new Error(`kiwify sales endpoint ${sale.status}`);
    if (!sale.ok) return null;
    const s: unknown = await sale.json();
    const email = normalizeEmail(first(s, 'customer.email', 'Customer.email', 'data.customer.email'));
    return email ? { email, name: str(first(s, 'customer.name', 'customer.full_name', 'data.customer.name')) } : null;
  },
};
