// Google sends the browser back here with a code. Exchange it, check the claims, link or create the account, open a session.
import { createSession, upsertUser } from '../../../_lib/account.ts';
import type { User } from '../../../_lib/account.ts';
import type { Env } from '../../../_lib/env.ts';
import { safeEqual } from '../../../_lib/crypto.ts';
import { OAUTH_COOKIE, OAUTH_PATH, callbackUrl, readIdToken, tokenUrl, unpackFlow } from '../../../_lib/google.ts';
import { cookie, normalizeEmail, nowIso, readCookie, redirect, safeNext } from '../../../_lib/util.ts';

const ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const clear = cookie(request, OAUTH_COOKIE, '', 0, OAUTH_PATH);
  const failed = (why: string) => {
    console.warn('google sign-in failed:', why);
    return redirect('/#/account/google-error', [clear]);
  };
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return failed('not configured');
  const url = new URL(request.url);
  const flow = unpackFlow(readCookie(request, OAUTH_COOKIE));
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state') ?? '';
  if (!flow || !code || !safeEqual(state, flow.state)) return failed('state');

  const res = await fetch(tokenUrl(env), {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({
      code,
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      redirect_uri: callbackUrl(request),
      grant_type: 'authorization_code',
      code_verifier: flow.verifier,
    }),
  });
  if (!res.ok) return failed(`token endpoint ${res.status}`);
  const data: unknown = await res.json().catch(() => null);
  const idToken = typeof data === 'object' && data !== null ? (data as Record<string, unknown>).id_token : null;
  const c = typeof idToken === 'string' ? readIdToken(idToken) : null;
  const email = normalizeEmail(c?.email);
  if (!c || !email || !c.sub) return failed('claims');
  if (!ISSUERS.has(c.iss) || c.aud !== env.GOOGLE_CLIENT_ID || c.exp * 1000 < Date.now() || c.nonce !== flow.nonce) return failed('claims');
  if (!c.emailVerified) return failed('e-mail not verified');

  // A Google account already linked keeps its account even if its e-mail changed; otherwise link by verified e-mail.
  const linked = await env.DB.prepare(
    `SELECT u.id, u.email, u.name, u.created_at AS createdAt, u.status FROM identities i JOIN users u ON u.id = i.user_id
      WHERE i.provider = 'google' AND i.subject = ?`,
  ).bind(c.sub).first<User>();
  const user = linked ?? (await upsertUser(env, email, c.name, 'Google'));
  if (!linked) {
    await env.DB.prepare('INSERT INTO identities (provider, subject, user_id, email, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT DO NOTHING')
      .bind('google', c.sub, user.id, email, nowIso()).run();
  }
  if (user.status !== 'active') return failed('blocked');
  return redirect(`/${safeNext(flow.next)}`, [clear, await createSession(env, request, user.id, 'google')]);
};
