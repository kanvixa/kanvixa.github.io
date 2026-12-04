// Meta Conversions API: server events (CompleteRegistration, InitiateCheckout, Purchase, SubscriptionRenewal), only for
// accounts whose owner accepted the cookie notice (users.ads_consent = 1). Every event goes through an outbox (table
// meta_events, migration 0004): written first, sent after, retried when Meta is slow or down, never sent twice.
// Nothing here may delay or break a request: callers run these inside waitUntil, and every failure ends in one log
// line that carries only the event name, the event id, the HTTP status and Meta's error code.
import type { Env } from './env.ts';
import { sha256Hex } from './crypto.ts';

export const GRAPH_VERSION = 'v26.0'; // newest stable on 2026-12-04 (developers.facebook.com/docs/graph-api/changelog)
const DEFAULT_PIXEL = '1162487563306491';
const SITE = 'https://ailibraryhub.com/';
const TIMEOUT_MS = 3000;
const DAY_MS = 86_400_000;

/** Wait after each failed attempt, in seconds: 1 min, 5 min, 30 min, 2 h, 6 h, 24 h. A failure after the last one = 'failed'. */
export const BACKOFF_S = [60, 300, 1800, 7200, 21_600, 86_400];
/** Meta refuses an event older than 7 days, so a row that old stops being retried. */
export const MAX_AGE_S = 7 * 86_400;
const LEASE_S = 120;        // a row being sent is out of reach for this long; a run that died frees it by itself
const DRAIN_EVERY_MS = 30_000;
const DRAIN_ON_REQUEST = 5;
const PARALLEL = 5;         // Workers keep 6 connections open at once; more would wait in line with the 3 s clock running

const nowSec = (): number => Math.floor(Date.now() / 1000);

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
  name: 'CompleteRegistration' | 'InitiateCheckout' | 'Purchase' | 'SubscriptionRenewal';
  eventId: string;
  hash: string;                      // storefront route the event belongs to, e.g. '#/pricing'
  time?: number;                     // epoch seconds of the conversion itself; absent = now
  custom?: Record<string, unknown>;  // custom_data
}

const FB_COOKIE = /^fb\.\d\.[A-Za-z0-9._-]+$/;
const fbCookie = (v: unknown): string | null => (typeof v === 'string' && v.length <= 500 && FB_COOKIE.test(v) ? v : null);

/** Event id the browser sent so Meta can match its pixel event with ours (uuid-like, up to 64 characters), or null. */
export const eventIdOf = (v: unknown): string | null => (typeof v === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(v) ? v : null);

export const UTM_KEYS = ['source', 'medium', 'campaign', 'content', 'term'] as const;

/** `utm` of the consent body to the JSON text kept in users.ads_utm: only the five known keys, each a printable text of
 *  up to 120 characters (anything else is left out). null when nothing is left. */
export function parseUtm(v: unknown): string | null {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return null;
  const out: Record<string, string> = {};
  for (const k of UTM_KEYS) {
    const x = (v as Record<string, unknown>)[k];
    const s = typeof x === 'string' ? x.trim() : '';
    if (s && s.length <= 120 && !/\p{C}/u.test(s)) out[k] = s;
  }
  return Object.keys(out).length ? JSON.stringify(out) : null;
}

/** Checkout address plus utm_source … utm_term (the names Kiwify reads as tracking parameters) from users.ads_utm. */
export function withUtm(url: string, adsUtm: string | null): string {
  let raw: unknown = null;
  try { raw = adsUtm ? JSON.parse(adsUtm) : null; } catch { /* not JSON = no UTMs */ }
  const stored = parseUtm(raw); // read back through the same filter
  if (!stored) return url;
  const u = new URL(url);
  for (const [k, v] of Object.entries(JSON.parse(stored) as Record<string, string>)) u.searchParams.set(`utm_${k}`, v);
  return u.toString();
}

/** UTMs stored for an account, only while it has consent. null = none, or no consent. Never throws. */
export async function consentedUtm(env: Env, userId: string): Promise<string | null> {
  try {
    const r = await env.DB.prepare('SELECT ads_utm FROM users WHERE id = ? AND ads_consent = 1').bind(userId).first<{ ads_utm: string | null }>();
    return r?.ads_utm ?? null;
  } catch {
    return null; // before migration 0004 the column does not exist: the checkout goes on without UTMs
  }
}

/** Body of POST /api/ads/consent. null = not `{ consent: boolean }`. An fbp/fbc that is not a Meta cookie value
 *  (fb.<digit>.…, up to 500 characters) or a UTM that is not a short printable text is dropped instead of refusing the
 *  choice; without consent everything is null. */
export function parseConsent(body: Record<string, unknown> | null): { consent: boolean; fbp: string | null; fbc: string | null; utm: string | null } | null {
  if (!body || typeof body.consent !== 'boolean') return null;
  const c = body.consent;
  return { consent: c, fbp: c ? fbCookie(body.fbp) : null, fbc: c ? fbCookie(body.fbc) : null, utm: c ? parseUtm(body.utm) : null };
}

/** The event without user_data: this is what the outbox stores. */
const eventBody = (ev: AdsEvent, nowMs: number): Record<string, unknown> => ({
  event_name: ev.name,
  event_time: ev.time ?? Math.floor(nowMs / 1000),
  event_id: ev.eventId,
  action_source: 'website',
  event_source_url: SITE + ev.hash,
  ...(ev.custom && { custom_data: ev.custom }),
});

/** user_data from what is stored for the account. null without consent or without a user agent: nothing may be sent. */
async function userData(a: AdsAccount): Promise<Record<string, unknown> | null> {
  if (a.ads_consent !== 1 || !a.ads_ua) return null; // Meta requires the browser's user agent on a website event
  return {
    em: [await sha256Hex(a.email.trim().toLowerCase())],
    external_id: [await sha256Hex(a.id)],
    ...(a.ads_fbp && { fbp: a.ads_fbp }),
    ...(a.ads_fbc && { fbc: a.ads_fbc }),
    ...(a.ads_ip && { client_ip_address: a.ads_ip }),
    client_user_agent: a.ads_ua,
  };
}

/** One entry of the `data` array, from what is stored for the account. null without consent: nothing is built, nothing is sent. */
export async function buildEvent(a: AdsAccount, ev: AdsEvent, nowMs = Date.now()): Promise<Record<string, unknown> | null> {
  const user_data = await userData(a);
  return user_data && { ...eventBody(ev, nowMs), user_data };
}

/** How one send ended. temporary = worth trying again (network, timeout, 5xx, 429); permanent = Meta refused it (other 4xx). */
export type SendResult = { kind: 'sent' } | { kind: 'temporary' | 'permanent'; error: string };

/** One POST to Meta. Never throws; a failure is one log line. The caller checks the token first. */
async function post(env: Env, name: string, eventId: string, data: Record<string, unknown>): Promise<SendResult> {
  try {
    const base = (env.META_CAPI_URL || 'https://graph.facebook.com').replace(/\/+$/, '');
    const r = await fetch(`${base}/${GRAPH_VERSION}/${env.META_PIXEL_ID || DEFAULT_PIXEL}/events`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      // The token goes in the body, never in the address, so it cannot end up in a log of URLs.
      body: JSON.stringify({ data: [data], access_token: env.META_CAPI_TOKEN, ...(env.META_TEST_EVENT_CODE && { test_event_code: env.META_TEST_EVENT_CODE }) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (r.ok) return { kind: 'sent' };
    const err = (await r.json().catch(() => null) as { error?: { code?: unknown; error_subcode?: unknown } } | null)?.error;
    const code = String(err?.code ?? '-').slice(0, 12), sub = String(err?.error_subcode ?? '-').slice(0, 12);
    console.warn(`meta capi: ${name} ${eventId} refused, http ${r.status}, code ${code}, subcode ${sub}`);
    return { kind: r.status >= 500 || r.status === 429 ? 'temporary' : 'permanent', error: `http ${r.status}, code ${code}` };
  } catch (e) {
    const what = e instanceof Error ? e.name : 'error';
    console.warn(`meta capi: ${name} ${eventId} failed, ${what}`);
    return { kind: 'temporary', error: `no answer (${what})` };
  }
}

/** Sends one event straight away, outside the outbox. Never throws: no consent = nothing; no token = one log line. */
export async function sendEvent(env: Env, account: AdsAccount, ev: AdsEvent): Promise<void> {
  const data = await buildEvent(account, ev).catch(() => null);
  if (!data) return;
  if (!env.META_CAPI_TOKEN) { console.warn(`meta capi: ${ev.name} not sent, META_CAPI_TOKEN is not set`); return; }
  await post(env, ev.name, ev.eventId, data);
}

// ---- Outbox ----

export type OutboxStatus = 'pending' | 'sent' | 'failed' | 'dropped';
interface OutboxRow { id: number; event_name: string; event_id: string; account_id: string; payload: string; event_time: number; attempts: number }
interface Settled { status: OutboxStatus; attempts: number; nextAt: number; error: string | null }

/** What a row becomes after one send. `attempts` = sends made before this one. */
export function settle(attempts: number, eventTime: number, nowS: number, r: SendResult): Settled {
  const n = attempts + 1;
  if (r.kind === 'sent') return { status: 'sent', attempts: n, nextAt: nowS, error: null };
  const wait = BACKOFF_S[n - 1];
  if (r.kind === 'permanent' || wait === undefined || nowS - eventTime >= MAX_AGE_S) return { status: 'failed', attempts: n, nextAt: nowS, error: r.error };
  return { status: 'pending', attempts: n, nextAt: nowS + wait, error: r.error };
}

/** One attempt for a claimed row: consent is read again from the account as it is now. */
async function attempt(env: Env, row: OutboxRow, account: AdsAccount | undefined, nowS: number): Promise<Settled> {
  if (nowS - row.event_time >= MAX_AGE_S) return { status: 'failed', attempts: row.attempts, nextAt: nowS, error: 'older than 7 days' };
  const user_data = account ? await userData(account) : null;
  if (!user_data) return { status: 'dropped', attempts: row.attempts, nextAt: nowS, error: 'no consent' };
  return settle(row.attempts, row.event_time, nowS, await post(env, row.event_name, row.event_id, { ...(JSON.parse(row.payload) as Record<string, unknown>), user_data }));
}

/** Sends rows this run has claimed and writes how each ended. Two reads/writes in the database whatever the number of rows. */
async function deliver(env: Env, rows: OutboxRow[], nowS: number): Promise<Record<OutboxStatus, number>> {
  const counts: Record<OutboxStatus, number> = { pending: 0, sent: 0, failed: 0, dropped: 0 };
  if (!rows.length) return counts;
  const ids = [...new Set(rows.map(r => r.account_id))];
  const accounts = await env.DB.prepare(`SELECT ${ADS_COLUMNS} FROM users WHERE id IN (${ids.map(() => '?').join(', ')})`).bind(...ids).all<AdsAccount>();
  const byId = new Map(accounts.results.map(a => [a.id, a]));
  const writes: D1PreparedStatement[] = [];
  for (let i = 0; i < rows.length; i += PARALLEL) {
    await Promise.all(rows.slice(i, i + PARALLEL).map(async row => {
      const s = await attempt(env, row, byId.get(row.account_id), nowS);
      counts[s.status]++;
      // "AND status = 'pending'": a row dropped meanwhile by a withdrawal of consent stays dropped.
      writes.push(env.DB.prepare("UPDATE meta_events SET status = ?, attempts = ?, next_at = ?, last_error = ?, sent_at = ? WHERE id = ? AND status = 'pending'")
        .bind(s.status, s.attempts, s.nextAt, s.error, s.status === 'sent' ? new Date().toISOString() : null, row.id));
    }));
  }
  await env.DB.batch(writes);
  return counts;
}

/** Writes the event in the outbox and makes the first send. false = nothing new (same event already there, or no token).
 *  The unique key (event_name, event_id) is the idempotency: the second insert of an event does nothing and sends nothing. */
export async function enqueue(env: Env, accountId: string, ev: AdsEvent, nowS = nowSec()): Promise<boolean> {
  try {
    // Without the token the whole feature is inert: no row, no send.
    if (!env.META_CAPI_TOKEN) { console.warn(`meta capi: ${ev.name} not queued, META_CAPI_TOKEN is not set`); return false; }
    const body = eventBody(ev, nowS * 1000);
    const row: OutboxRow = { id: 0, event_name: ev.name, event_id: ev.eventId, account_id: accountId, payload: JSON.stringify(body), event_time: Number(body.event_time), attempts: 0 };
    // Born already leased to this run (next_at in the future), so a drain on another request cannot send it too.
    const made = await env.DB.prepare(
      `INSERT OR IGNORE INTO meta_events (event_name, event_id, account_id, payload, event_time, status, attempts, next_at, created_at)
       VALUES (?, ?, ?, ?, ?, 'pending', 0, ?, ?) RETURNING id`,
    ).bind(row.event_name, row.event_id, row.account_id, row.payload, row.event_time, nowS + LEASE_S, new Date().toISOString()).first<{ id: number }>();
    if (!made) return false;
    await deliver(env, [{ ...row, id: made.id }], nowS);
    return true;
  } catch (e) {
    console.warn(`meta capi: ${ev.name} ${ev.eventId} failed, ${e instanceof Error ? e.name : 'error'}`);
    return false;
  }
}

/** Sends up to `limit` due rows. Each row is claimed in one statement (next_at moves forward and the row comes back),
 *  so two runs at the same moment never take the same row. Returns how many rows ended in each status. */
export async function drain(env: Env, limit: number, nowS = nowSec()): Promise<Record<OutboxStatus, number>> {
  if (!env.META_CAPI_TOKEN) return { pending: 0, sent: 0, failed: 0, dropped: 0 };
  const due = await env.DB.prepare(
    `UPDATE meta_events SET next_at = ?1
      WHERE id IN (SELECT id FROM meta_events WHERE status = 'pending' AND next_at <= ?2 ORDER BY next_at LIMIT ?3)
        AND status = 'pending' AND next_at <= ?2
      RETURNING id, event_name, event_id, account_id, payload, event_time, attempts`,
  ).bind(nowS + LEASE_S, nowS, limit).all<OutboxRow>();
  return deliver(env, due.results, nowS);
}

let lastDrainMs = 0;
/** For the /api middleware: a small drain at most once every 30 seconds per isolate. Returns the promise for waitUntil,
 *  or null when it is not time (or the feature is off). Pages Functions have no cron, so requests are the clock. */
export function drainSoon(env: Env, nowMs = Date.now()): Promise<void> | null {
  if (!env.META_CAPI_TOKEN || nowMs - lastDrainMs < DRAIN_EVERY_MS) return null;
  lastDrainMs = nowMs;
  return drain(env, DRAIN_ON_REQUEST).then(() => undefined, e => console.warn(`meta capi: drain failed, ${e instanceof Error ? e.name : 'error'}`));
}

// ---- The events ----

const ipOf = (request: Request): string | null => request.headers.get('cf-connecting-ip')?.slice(0, 64) || null;
const uaOf = (request: Request): string | null => request.headers.get('user-agent')?.slice(0, 512) || null;

/** POST /api/ads/consent. Returns the CompleteRegistration to send (call it inside waitUntil), or null when there is none.
 *  A function, not a promise: an async function that returns a promise waits for it, and the answer must not wait for Meta. */
export async function saveConsent(
  env: Env, request: Request, user: { id: string; createdAt: string },
  c: { consent: boolean; fbp: string | null; fbc: string | null; utm: string | null },
): Promise<(() => Promise<unknown>) | null> {
  if (!c.consent) {
    await env.DB.batch([
      env.DB.prepare('UPDATE users SET ads_consent = 0, ads_fbp = NULL, ads_fbc = NULL, ads_ip = NULL, ads_ua = NULL, ads_utm = NULL WHERE id = ?').bind(user.id),
      // Events of this account still waiting for a retry are never sent.
      env.DB.prepare("UPDATE meta_events SET status = 'dropped', last_error = 'consent withdrawn' WHERE account_id = ? AND status = 'pending'").bind(user.id),
    ]);
    return null;
  }
  // A later call without UTMs (another visit) keeps the ones already stored.
  const was = await env.DB.prepare('UPDATE users SET ads_consent = 1, ads_fbp = ?, ads_fbc = ?, ads_ip = ?, ads_ua = ?, ads_utm = COALESCE(?, ads_utm) WHERE id = ? RETURNING ads_reg_sent')
    .bind(c.fbp, c.fbc, ipOf(request), uaOf(request), c.utm, user.id).first<{ ads_reg_sent: number }>();
  // Only an account less than 24 hours old; once per account by the outbox key. ads_reg_sent is no longer written: it is
  // only read, so an account that had its event sent before the outbox existed (2026-12-04) does not get a second one.
  if (!was || was.ads_reg_sent === 1 || !(Date.parse(user.createdAt) > Date.now() - DAY_MS)) return null;
  return () => enqueue(env, user.id, { name: 'CompleteRegistration', eventId: `reg-${user.id}`, hash: '#/account' });
}

/** "R$ 1.497,00" or "$12" -> 1497 or 12; null when the text has no number. The display price is the only price the site knows. */
export function priceNumber(s: string | null | undefined): number | null {
  const m = String(s ?? '').match(/\d[\d.,]*/);
  if (!m) return null;
  let n = m[0].replace(/[.,]$/, '');
  n = /[.,]\d{2}$/.test(n) ? n.slice(0, -3).replace(/[.,]/g, '') + '.' + n.slice(-2) : n.replace(/[.,]/g, '');
  const v = Number(n);
  return v > 0 ? v : null;
}

const PLAN_NAME = { lifetime: 'Lifetime', builder: 'Builder' } as const;

/** GET /api/checkout: refreshes IP and User-Agent (one statement that matches only with consent) and queues InitiateCheckout.
 *  `price` and `currency` are the ones of the platform the buyer is being sent to (adapter.price / adapter.currency), so a
 *  checkout in dollars reports dollars. If one platform ever charges in more than one currency (international checkout on
 *  Kiwify, a price per country), the currency of the price actually shown to this buyer has to arrive here instead. */
export async function trackCheckout(
  env: Env, request: Request, userId: string, plan: 'lifetime' | 'builder', price: string | null, currency: string, eid: string | null,
): Promise<void> {
  try {
    const a = await env.DB.prepare('UPDATE users SET ads_ip = ?, ads_ua = ? WHERE id = ? AND ads_consent = 1 RETURNING id')
      .bind(ipOf(request), uaOf(request), userId).first<{ id: string }>();
    if (!a) return;
    const value = priceNumber(price);
    await enqueue(env, userId, {
      name: 'InitiateCheckout', eventId: eid ?? crypto.randomUUID(), hash: '#/pricing',
      custom: { content_type: 'product', content_name: PLAN_NAME[plan], content_ids: [plan], num_items: 1, ...(value && /^[A-Z]{3}$/.test(currency) && { value, currency }) },
    });
  } catch (e) {
    console.warn(`meta capi: InitiateCheckout failed, ${e instanceof Error ? e.name : 'error'}`);
  }
}

/** Time of the conversion in epoch seconds: the platform's own time, or now when it is missing, in the future or older
 *  than 7 days (Meta refuses those; a renewal can arrive carrying the date of the first order). */
export function clampTime(iso: string | null, nowS: number): number {
  const t = iso ? Math.floor(Date.parse(iso) / 1000) : Number.NaN;
  return Number.isFinite(t) && t <= nowS && nowS - t < MAX_AGE_S ? t : nowS;
}

export interface PaidOrder {
  orderId: string;
  product: 'lifetime' | 'builder';
  amountCents: number | null;
  currency: string | null;
  occurredAt: string | null;  // payment time from the webhook, ISO 8601
  renewal: boolean;           // a later charge of a Builder subscription
}

/** The event of a paid order. null = no valid amount (> 0) or no 3-letter currency: Meta would count a sale of nothing. */
export function purchaseEvent(p: PaidOrder, nowS: number): AdsEvent | null {
  const currency = (p.currency ?? '').toUpperCase();
  if (typeof p.amountCents !== 'number' || !Number.isFinite(p.amountCents) || p.amountCents <= 0 || !/^[A-Z]{3}$/.test(currency)) return null;
  const value = p.amountCents / 100;
  return {
    // A renewal is not a new sale: it goes as a custom event, with the renewal's own order id.
    name: p.renewal ? 'SubscriptionRenewal' : 'Purchase', eventId: p.orderId, hash: '#/account/welcome', time: clampTime(p.occurredAt, nowS),
    custom: {
      value, currency, order_id: p.orderId, content_ids: [p.product], content_type: 'product', content_name: PLAN_NAME[p.product],
      contents: [{ id: p.product, quantity: 1, item_price: value }], num_items: 1,
    },
  };
}

/** Webhook: a paid event that granted access. Purchase is decided by the outbox key ('Purchase', order id): the second
 *  notification of the same order (Kiwify sends order_approved and subscription_renewed together, even at the same
 *  instant) inserts nothing and sends nothing. Never changes who gets access: it runs after the grant, in waitUntil. */
export async function trackPurchase(
  env: Env, p: Omit<PaidOrder, 'renewal'> & { provider: string; accountId: string | null },
): Promise<void> {
  try {
    if (!env.META_CAPI_TOKEN) { console.warn('meta capi: Purchase not queued, META_CAPI_TOKEN is not set'); return; }
    if (!p.accountId) { console.warn(`meta capi: Purchase ${p.orderId} not queued, the order came without the account reference (sck)`); return; }
    // Renewal = the buyer of this order already had an earlier Builder charge under another order id. The platform's event
    // name cannot tell (the first charge also arrives as subscription_renewed), and created_at is our own clock.
    // ponytail: someone who lets Builder lapse and subscribes again months later also counts as a renewal; tell them
    // apart by the platform's subscription id (a new purchases column) if that ever matters for the ads.
    const renewal = p.product === 'builder' && !!await env.DB.prepare(
      `SELECT 1 AS x FROM purchases o JOIN purchases p ON p.user_id = o.user_id
        WHERE o.provider = ?1 AND o.provider_order_id = ?2 AND p.provider = ?1 AND p.product_code = 'builder'
          AND p.id <> o.id AND p.created_at < o.created_at LIMIT 1`,
    ).bind(p.provider, p.orderId).first();
    const ev = purchaseEvent({ ...p, renewal }, nowSec());
    if (!ev) { console.warn(`meta capi: Purchase ${p.orderId} not queued, the order has no valid amount or currency`); return; }
    await enqueue(env, p.accountId, ev);
  } catch (e) {
    console.warn(`meta capi: Purchase ${p.orderId} failed, ${e instanceof Error ? e.name : 'error'}`);
  }
}
