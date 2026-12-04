// Meta Conversions API: three server events (CompleteRegistration, InitiateCheckout, Purchase), only for accounts whose
// owner accepted the cookie notice (users.ads_consent = 1). Nothing here may delay or break a request: callers run these
// inside waitUntil, and every failure ends in one log line without personal data.
import type { Env } from './env.ts';
import { sha256Hex } from './crypto.ts';

export const GRAPH_VERSION = 'v26.0'; // newest stable on 2026-12-04 (developers.facebook.com/docs/graph-api/changelog)
const DEFAULT_PIXEL = '1162487563306491';
const SITE = 'https://ailibraryhub.com/';
const TIMEOUT_MS = 3000;
const DAY_MS = 86_400_000;

/** The columns of `users` an event is built from. */
export interface AdsAccount {
  id: string;
  email: string;
  ads_consent: number;
  ads_fbp: string | null;
  ads_fbc: string | null;
  ads_ip: string | null;
  ads_ua: string | null;
}
const ADS_COLUMNS = 'id, email, ads_consent, ads_fbp, ads_fbc, ads_ip, ads_ua';

export interface AdsEvent {
  name: 'CompleteRegistration' | 'InitiateCheckout' | 'Purchase';
  eventId: string;
  hash: string;                      // storefront route the event belongs to, e.g. '#/pricing'
  custom?: Record<string, unknown>;  // custom_data
}

const FB_COOKIE = /^fb\.\d\.[A-Za-z0-9._-]+$/;
const fbCookie = (v: unknown): string | null => (typeof v === 'string' && v.length <= 500 && FB_COOKIE.test(v) ? v : null);

/** Event id the browser sent so Meta can match its pixel event with ours (uuid-like, up to 64 characters), or null. */
export const eventIdOf = (v: unknown): string | null => (typeof v === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(v) ? v : null);

/** Body of POST /api/ads/consent. null = not `{ consent: boolean }`. An fbp/fbc that is not a Meta cookie value
 *  (fb.<digit>.…, up to 500 characters) is dropped instead of refusing the choice; without consent both are always null. */
export function parseConsent(body: Record<string, unknown> | null): { consent: boolean; fbp: string | null; fbc: string | null } | null {
  if (!body || typeof body.consent !== 'boolean') return null;
  return { consent: body.consent, fbp: body.consent ? fbCookie(body.fbp) : null, fbc: body.consent ? fbCookie(body.fbc) : null };
}

/** One entry of the `data` array, from what is stored for the account. null without consent: nothing is built, nothing is sent. */
export async function buildEvent(a: AdsAccount, ev: AdsEvent, nowMs = Date.now()): Promise<Record<string, unknown> | null> {
  if (a.ads_consent !== 1 || !a.ads_ua) return null; // Meta requires the browser's user agent on a website event
  return {
    event_name: ev.name,
    event_time: Math.floor(nowMs / 1000),
    event_id: ev.eventId,
    action_source: 'website',
    event_source_url: SITE + ev.hash,
    user_data: {
      em: [await sha256Hex(a.email.trim().toLowerCase())],
      external_id: [await sha256Hex(a.id)],
      ...(a.ads_fbp && { fbp: a.ads_fbp }),
      ...(a.ads_fbc && { fbc: a.ads_fbc }),
      ...(a.ads_ip && { client_ip_address: a.ads_ip }),
      ...(a.ads_ua && { client_user_agent: a.ads_ua }),
    },
    ...(ev.custom && { custom_data: ev.custom }),
  };
}

/** Sends one event. Never throws: no consent = nothing; no token, an error answer or more than 3 seconds = one log line. */
export async function sendEvent(env: Env, account: AdsAccount, ev: AdsEvent): Promise<void> {
  try {
    const data = await buildEvent(account, ev);
    if (!data) return;
    if (!env.META_CAPI_TOKEN) { console.warn(`meta capi: ${ev.name} not sent, META_CAPI_TOKEN is not set`); return; }
    const base = (env.META_CAPI_URL || 'https://graph.facebook.com').replace(/\/+$/, '');
    const r = await fetch(`${base}/${GRAPH_VERSION}/${env.META_PIXEL_ID || DEFAULT_PIXEL}/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // The token goes in the body, never in the address, so it cannot end up in a log of URLs.
      body: JSON.stringify({ data: [data], access_token: env.META_CAPI_TOKEN, ...(env.META_TEST_EVENT_CODE && { test_event_code: env.META_TEST_EVENT_CODE }) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!r.ok) {
      const err = (await r.json().catch(() => null) as { error?: { code?: unknown; error_subcode?: unknown } } | null)?.error;
      console.warn(`meta capi: ${ev.name} refused, http ${r.status}, code ${String(err?.code ?? '-')}, subcode ${String(err?.error_subcode ?? '-')}`);
    }
  } catch (e) {
    console.warn(`meta capi: ${ev.name} failed, ${e instanceof Error ? e.name : 'error'}`);
  }
}

const ipOf = (request: Request): string | null => request.headers.get('cf-connecting-ip')?.slice(0, 64) || null;
const uaOf = (request: Request): string | null => request.headers.get('user-agent')?.slice(0, 512) || null;

/** POST /api/ads/consent. Returns the CompleteRegistration to send (pass it to waitUntil), or null when there is none. */
export async function saveConsent(
  env: Env, request: Request, user: { id: string; email: string },
  c: { consent: boolean; fbp: string | null; fbc: string | null }, eid: string | null,
): Promise<Promise<void> | null> {
  if (!c.consent) {
    await env.DB.prepare('UPDATE users SET ads_consent = 0, ads_fbp = NULL, ads_fbc = NULL, ads_ip = NULL, ads_ua = NULL WHERE id = ?').bind(user.id).run();
    return null;
  }
  const ip = ipOf(request), ua = uaOf(request);
  const [, reg] = await env.DB.batch<{ id: string }>([
    env.DB.prepare('UPDATE users SET ads_consent = 1, ads_fbp = ?, ads_fbc = ?, ads_ip = ?, ads_ua = ? WHERE id = ?').bind(c.fbp, c.fbc, ip, ua, user.id),
    // Claimed once: only an account less than 24 hours old, and only the first time.
    env.DB.prepare('UPDATE users SET ads_reg_sent = 1 WHERE id = ? AND ads_reg_sent = 0 AND created_at > ? RETURNING id')
      .bind(user.id, new Date(Date.now() - DAY_MS).toISOString()),
  ]);
  if (!reg?.results.length) return null;
  return sendEvent(env, { id: user.id, email: user.email, ads_consent: 1, ads_fbp: c.fbp, ads_fbc: c.fbc, ads_ip: ip, ads_ua: ua },
    { name: 'CompleteRegistration', eventId: eid ?? crypto.randomUUID(), hash: '#/account' });
}

/** GET /api/checkout: refreshes IP and User-Agent and sends InitiateCheckout, in one statement that matches only with consent. */
/** "R$ 1.497,00" or "$12" -> 1497 or 12; null when the text has no number. The display price is the only price the site knows. */
export function priceNumber(s: string | null | undefined): number | null {
  const m = String(s ?? '').match(/\d[\d.,]*/);
  if (!m) return null;
  let n = m[0].replace(/[.,]$/, '');
  n = /[.,]\d{2}$/.test(n) ? n.slice(0, -3).replace(/[.,]/g, '') + '.' + n.slice(-2) : n.replace(/[.,]/g, '');
  const v = Number(n);
  return v > 0 ? v : null;
}

export async function trackCheckout(env: Env, request: Request, userId: string, contentName: 'Lifetime' | 'Builder', eid: string | null): Promise<void> {
  try {
    const a = await env.DB.prepare(`UPDATE users SET ads_ip = ?, ads_ua = ? WHERE id = ? AND ads_consent = 1 RETURNING ${ADS_COLUMNS}`)
      .bind(ipOf(request), uaOf(request), userId).first<AdsAccount>();
    const value = priceNumber(contentName === 'Builder' ? env.PRICE_BUILDER_BRL : env.PRICE_LIFETIME_BRL);
    if (a) await sendEvent(env, a, { name: 'InitiateCheckout', eventId: eid ?? crypto.randomUUID(), hash: '#/pricing', custom: { content_type: 'product', content_name: contentName, content_ids: [contentName.toLowerCase()], num_items: 1,
        ...(value && { value, currency: 'BRL' }) } });
  } catch (e) {
    console.warn(`meta capi: InitiateCheckout failed, ${e instanceof Error ? e.name : 'error'}`);
  }
}

/** Webhook: Purchase for the first grant of an order, when the account that opened the checkout (clientRef) has consent. */
export async function trackPurchase(
  env: Env, p: { provider: string; orderId: string; accountId: string; product: 'lifetime' | 'builder'; amountCents: number | null; currency: string },
): Promise<void> {
  try {
    const a = await env.DB.prepare(`SELECT ${ADS_COLUMNS} FROM users WHERE id = ? AND ads_consent = 1`).bind(p.accountId).first<AdsAccount>();
    if (!a) return;
    // 'granted' is also the outcome of a second paid event of the same order (Kiwify sends order_approved and
    // subscription_renewed together): only the first one is a purchase.
    // The + keeps SQLite on the (provider, order_id) index: one or two rows read instead of every granted event.
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM webhook_events WHERE provider = ? AND order_id = ? AND +outcome = 'granted'")
      .bind(p.provider, p.orderId).first<{ n: number }>();
    if (n?.n !== 1) return;
    await sendEvent(env, a, {
      name: 'Purchase', eventId: p.orderId, hash: '#/account/welcome',
      custom: {
        ...(p.amountCents !== null && { value: p.amountCents / 100 }),
        currency: p.currency, order_id: p.orderId, content_ids: [p.product], content_type: 'product',
        content_name: p.product === 'builder' ? 'Builder' : 'Lifetime',
      },
    });
  } catch (e) {
    console.warn(`meta capi: Purchase failed, ${e instanceof Error ? e.name : 'error'}`);
  }
}
