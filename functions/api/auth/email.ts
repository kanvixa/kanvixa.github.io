// Sign-in link by e-mail. Sent only to the address typed, only when asked, and rate limited per address, per network
// and for the whole site. The link is tied to this browser by a short cookie (see verify.ts).
import { LINK_COOKIE } from '../../_lib/account.ts';
import { isOn } from '../../_lib/env.ts';
import type { Env } from '../../_lib/env.ts';
import { randomToken, sha256Hex } from '../../_lib/crypto.ts';
import { mailReady, sendSignInLink } from '../../_lib/mail.ts';
import { clientIp, cookie, emailKey, fail, ipKey, isLocal, json, normalizeEmail, readJson, siteUrl } from '../../_lib/util.ts';

const MIN = 60_000;
const HOUR = 3_600_000;
const LINK_MS = 20 * MIN;
const PER_ADDRESS_HOUR = 5;
const PER_IP_HOUR = 20;
const SITE_PER_MIN = 20; // protects the e-mail quota from a flood of different addresses
const iso = (ms: number): string => new Date(ms).toISOString();

export const onRequestPost: PagesFunction<Env> = async ({ request, env, waitUntil }) => {
  const body = await readJson(request);
  const email = normalizeEmail(body?.email);
  if (!email) return fail(400, 'invalid_email', 'Enter a valid e-mail address.');
  const lang = body?.lang === 'pt' ? 'pt' : 'en';
  const canMail = mailReady(env);
  const dev = !canMail && isOn(env.DEV_LOGIN_LINKS) && isLocal(request);
  if (!canMail && !dev) return fail(503, 'mail_off', 'Sign-in by e-mail is not available yet.');

  const now = Date.now();
  const key = emailKey(email);
  // Without a secret salt the network is not stored (a public salt makes the hash reversible) and its limit is skipped.
  if (!env.HASH_SALT) console.warn('HASH_SALT is not set: the per-network limit of sign-in links is off');
  const ipHash = env.HASH_SALT ? await sha256Hex(`${env.HASH_SALT}:${ipKey(clientIp(request))}`) : null;
  const token = randomToken();
  const bind = randomToken(16);
  // Limits checked and the link stored in ONE statement: D1 runs writes one at a time, so parallel calls cannot all pass.
  const res = await env.DB.prepare(
    `INSERT INTO login_tokens (token_hash, email, email_key, ip_hash, bind_hash, created_at, expires_at)
     SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7
      WHERE NOT EXISTS (SELECT 1 FROM login_tokens WHERE email_key = ?3 AND created_at > ?8)
        AND (SELECT COUNT(*) FROM login_tokens WHERE email_key = ?3 AND created_at > ?9) < ?10
        AND (?4 IS NULL OR (SELECT COUNT(*) FROM login_tokens WHERE ip_hash = ?4 AND created_at > ?9) < ?11)
        AND (SELECT COUNT(*) FROM login_tokens WHERE created_at > ?8) < ?12`,
  ).bind(
    await sha256Hex(token), email, key, ipHash, await sha256Hex(bind), iso(now), iso(now + LINK_MS),
    iso(now - MIN), iso(now - HOUR), PER_ADDRESS_HOUR, PER_IP_HOUR, SITE_PER_MIN,
  ).run();
  if (!res.meta.changes) return tooMany(env, key, ipHash, now);
  waitUntil(env.DB.prepare('DELETE FROM login_tokens WHERE created_at < ?').bind(iso(now - 48 * HOUR)).run().catch(e => console.error('cleanup', e)));

  const link = `${siteUrl(env, request)}/#/signin/${token}`;
  const tie = cookie(request, LINK_COOKIE, bind, LINK_MS / 1000, '/api/auth');
  if (dev) {
    console.log(`[dev] sign-in link for ${email}: ${link}`);
    return json({ ok: true, devLink: link }, 200, [tie]);
  }
  if (!(await sendSignInLink(env, email, link, lang))) {
    await env.DB.prepare('DELETE FROM login_tokens WHERE token_hash = ?').bind(await sha256Hex(token)).run();
    return fail(502, 'mail_failed', 'The e-mail could not be sent. Try again in a few minutes.');
  }
  return json({ ok: true }, 200, [tie]);
};

/** 429 with the wait until the limit that blocked the call frees up. */
async function tooMany(env: Env, key: string, ipHash: string | null, now: number): Promise<Response> {
  const s = await env.DB.prepare(
    `SELECT (SELECT MAX(created_at) FROM login_tokens WHERE email_key = ?1) AS lastAt,
            (SELECT COUNT(*) FROM login_tokens WHERE email_key = ?1 AND created_at > ?2) AS addrHour,
            (SELECT MIN(created_at) FROM login_tokens WHERE email_key = ?1 AND created_at > ?2) AS addrFirst,
            (SELECT COUNT(*) FROM login_tokens WHERE ip_hash = ?3 AND created_at > ?2) AS ipHour,
            (SELECT MIN(created_at) FROM login_tokens WHERE ip_hash = ?3 AND created_at > ?2) AS ipFirst`,
  ).bind(key, iso(now - HOUR), ipHash).first<{ lastAt: string | null; addrHour: number; addrFirst: string | null; ipHour: number; ipFirst: string | null }>();
  const waits: number[] = [];
  const last = Date.parse(s?.lastAt ?? '');
  if (last > now - MIN) waits.push(last + MIN - now);
  if (s && s.addrHour >= PER_ADDRESS_HOUR) waits.push(Date.parse(s.addrFirst ?? '') + HOUR - now);
  if (s && ipHash && s.ipHour >= PER_IP_HOUR) waits.push(Date.parse(s.ipFirst ?? '') + HOUR - now);
  const ms = Math.max(...waits.filter(Number.isFinite), 0) || MIN; // nothing personal: the site-wide minute cap
  return fail(429, 'too_many', 'Too many sign-in requests. Try again later.', { retryAfter: Math.max(1, Math.ceil(ms / 1000)) });
}
