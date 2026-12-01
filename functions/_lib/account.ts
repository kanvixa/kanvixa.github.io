// Accounts, sessions and access. Every lookup is by primary key or a unique index.
import { listOf } from './env.ts';
import type { Env } from './env.ts';
import { randomToken, sha256Hex } from './crypto.ts';
import { balanceOf, WEEKLY } from './credits.ts';
import { notifyAdmin } from './mail.ts';
import { cookie, fail, inMs, nowIso, readCookie } from './util.ts';

export const SESSION_COOKIE = 'alh_session';
export const LINK_COOKIE = 'alh_link'; // ties a sign-in link to the browser that asked for it
const SESSION_SECONDS = 30 * 86_400;
const DAY_MS = 86_400_000;

export interface User { id: string; email: string; name: string | null; createdAt: string; status: string }
export type Plan = 'free' | 'lifetime' | 'builder';
export interface Access { plan: Plan; all: boolean; admin: boolean }

type Ctx = EventContext<Env, string, Record<string, unknown>>;

export const isAdminEmail = (env: Env, email: string): boolean =>
  listOf(env.ADMIN_EMAILS).some(a => a.toLowerCase() === email.toLowerCase());

interface UserRow { id: string; email: string; name: string | null; created_at: string; status: string }
const toUser = (r: UserRow): User => ({ id: r.id, email: r.email, name: r.name, createdAt: r.created_at, status: r.status });

/** Account for an e-mail, created on first sight. A name only fills an empty one. `via` = how the person signed in. */
export async function upsertUser(env: Env, email: string, name: string | null, via = 'link por e-mail'): Promise<User> {
  const id = crypto.randomUUID();
  const row = await env.DB.prepare(
    `INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (email) DO UPDATE SET name = COALESCE(users.name, excluded.name)
     RETURNING id, email, name, created_at, status`,
  ).bind(id, email, name ? name.slice(0, 80) : null, nowIso()).first<UserRow>();
  if (!row) throw new Error('user upsert returned nothing');
  if (row.id === id) { // the row is new: the owner's notice (only with NOTIFY_ADMIN=on)
    await notifyAdmin(env, { subject: `Novo cadastro: ${email}`, lines: ['Novo cadastro no AI Library Hub.', `E-mail: ${email}`, `Nome: ${row.name ?? 'não informado'}`, `Entrou por: ${via}`] });
  }
  return toUser(row);
}

/** Starts a session and returns its Set-Cookie value. Expired sessions of the same person are cleared on the way. */
export async function createSession(env: Env, request: Request, userId: string, method: 'email' | 'google'): Promise<string> {
  const token = randomToken();
  const now = nowIso();
  await env.DB.batch([
    env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND expires_at < ?').bind(userId, now),
    env.DB.prepare('INSERT INTO sessions (id_hash, user_id, method, created_at, expires_at, last_seen_at) VALUES (?, ?, ?, ?, ?, ?)')
      .bind(await sha256Hex(token), userId, method, now, inMs(SESSION_SECONDS * 1000), now),
    env.DB.prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(now, userId),
  ]);
  return cookie(request, SESSION_COOKIE, token, SESSION_SECONDS);
}

export async function endSession(env: Env, request: Request): Promise<string> {
  const token = readCookie(request, SESSION_COOKIE);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE id_hash = ?').bind(await sha256Hex(token)).run();
  return cookie(request, SESSION_COOKIE, '', 0);
}

async function sessionUser(env: Env, request: Request): Promise<User | null> {
  const token = readCookie(request, SESSION_COOKIE);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.created_at, u.status, s.expires_at, s.last_seen_at
       FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.id_hash = ?`,
  ).bind(hash).first<UserRow & { expires_at: string; last_seen_at: string }>();
  if (!row || row.expires_at <= nowIso() || row.status !== 'active') return null;
  if (Date.parse(row.last_seen_at) < Date.now() - DAY_MS) {
    await env.DB.prepare('UPDATE sessions SET last_seen_at = ? WHERE id_hash = ?').bind(nowIso(), hash).run();
  }
  return toUser(row);
}

const seen = new WeakMap<Request, Promise<User | null>>();
/** Signed-in user of this request (looked up once per request). */
export function getUser(ctx: Ctx): Promise<User | null> {
  let p = seen.get(ctx.request);
  if (!p) seen.set(ctx.request, (p = sessionUser(ctx.env, ctx.request)));
  return p;
}

/** Plan and reach. Lifetime and administrators open every item; Builder (phase 2) opens items unlocked with credits. */
export async function accessOf(env: Env, user: User): Promise<Access> {
  const now = nowIso();
  const rows = await env.DB.prepare(
    `SELECT DISTINCT kind FROM entitlements
      WHERE user_id = ? AND revoked_at IS NULL AND starts_at <= ? AND (ends_at IS NULL OR ends_at > ?) AND kind IN ('lifetime', 'builder')`,
  ).bind(user.id, now, now).all<{ kind: string }>();
  const kinds = new Set(rows.results.map(r => r.kind));
  const plan: Plan = kinds.has('lifetime') ? 'lifetime' : kinds.has('builder') ? 'builder' : 'free';
  const admin = isAdminEmail(env, user.email);
  return { plan, all: admin || plan === 'lifetime', admin };
}

/** Phase 2: a single item unlocked with credits. */
export async function hasItemUnlock(env: Env, userId: string, slug: string): Promise<boolean> {
  const now = nowIso();
  const row = await env.DB.prepare(
    `SELECT 1 AS ok FROM entitlements WHERE user_id = ? AND kind = 'item' AND item_slug = ?
        AND revoked_at IS NULL AND starts_at <= ? AND (ends_at IS NULL OR ends_at > ?) LIMIT 1`,
  ).bind(userId, slug, now, now).first<{ ok: number }>();
  return !!row;
}

/** Admin gate: the user, or the error answer to return. */
export async function requireAdmin(ctx: Ctx): Promise<User | Response> {
  const user = await getUser(ctx);
  if (!user) return fail(401, 'signin', 'Sign in to continue.');
  if (!isAdminEmail(ctx.env, user.email)) return fail(403, 'not_admin', 'This area is for administrators.');
  return user;
}

/** What /api/me answers for a signed-in person. */
export async function accountView(env: Env, user: User): Promise<Record<string, unknown>> {
  const [access, balance, unlocked, purchases, entitlements] = await Promise.all([
    accessOf(env, user),
    balanceOf(env, user.id),
    env.DB.prepare("SELECT item_slug AS slug FROM entitlements WHERE user_id = ? AND kind = 'item' AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 1000")
      .bind(user.id).all<{ slug: string }>(),
    env.DB.prepare(
      `SELECT id, provider, provider_order_id AS orderId, product_code AS productCode, status, amount_cents AS amountCents,
              currency, paid_at AS paidAt, refunded_at AS refundedAt
         FROM purchases WHERE user_id = ? OR email = ? ORDER BY created_at DESC LIMIT 50`,
    ).bind(user.id, user.email).all(),
    env.DB.prepare(
      `SELECT id, kind, source, starts_at AS startsAt, ends_at AS endsAt, revoked_at AS revokedAt, note
         FROM entitlements WHERE user_id = ? ORDER BY created_at DESC LIMIT 50`,
    ).bind(user.id).all(),
  ]);
  return {
    user: { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt },
    plan: access.plan,
    access: { all: access.all, admin: access.admin },
    credits: balance === null ? null : { balance, weekly: WEEKLY }, // null = no paid Builder charge right now
    unlocked: unlocked.results.map(r => r.slug), // items opened with credits: prompts only, kept after the plan ends
    purchases: purchases.results,
    entitlements: entitlements.results,
  };
}
