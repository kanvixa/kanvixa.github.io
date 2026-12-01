// Consumes a sign-in link (once, before it expires) and opens a session. Creates the account on first sign-in.
// A link opened in the browser that asked for it signs in at once. Opened anywhere else (another device, or a link
// someone sent to trick a person into their account), it first answers 409 `confirm` with the masked address and
// signs in only when the person confirms. Mail scanners that run scripts stop at that step too.
import { LINK_COOKIE, createSession, upsertUser } from '../../_lib/account.ts';
import type { Env } from '../../_lib/env.ts';
import { safeEqual, sha256Hex } from '../../_lib/crypto.ts';
import { cookie, fail, json, maskEmail, nowIso, readCookie, readJson } from '../../_lib/util.ts';

export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  const body = await readJson(request);
  const token = typeof body?.token === 'string' ? body.token : '';
  const bad = () => fail(400, 'invalid_token', 'This link expired or was already used. Request a new one.');
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return bad();
  const now = nowIso();
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare(
    'SELECT email, bind_hash FROM login_tokens WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > ?',
  ).bind(hash, now).first<{ email: string; bind_hash: string | null }>();
  if (!row) return bad();
  const tie = readCookie(request, LINK_COOKIE);
  const sameBrowser = !!tie && !!row.bind_hash && safeEqual(await sha256Hex(tie), row.bind_hash);
  if (!sameBrowser && body?.confirm !== true) {
    return fail(409, 'confirm', 'Confirm the account this link signs in to.', { email: maskEmail(row.email) });
  }
  const used = await env.DB.prepare(
    'UPDATE login_tokens SET consumed_at = ? WHERE token_hash = ? AND consumed_at IS NULL AND expires_at > ? RETURNING email',
  ).bind(now, hash, now).first<{ email: string }>();
  if (!used) return bad();
  const user = await upsertUser(env, used.email, null);
  if (user.status !== 'active') return fail(403, 'blocked', 'This account is not active.');
  return json({ ok: true }, 200, [await createSession(env, request, user.id, 'email'), cookie(request, LINK_COOKIE, '', 0, '/api/auth')]);
};
