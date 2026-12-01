import type { Env } from './env.ts';

export const nowIso = (): string => new Date().toISOString();
export const inMs = (ms: number): string => new Date(Date.now() + ms).toISOString();

// Sanity check only; the e-mail itself proves the address works.
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)*\.(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/;

/** Trimmed, lower-case e-mail, or null when it does not look like one. */
export function normalizeEmail(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const e = v.trim().toLowerCase();
  return e.length <= 254 && EMAIL.test(e) ? e : null;
}

export function json(data: unknown, status = 200, cookies: string[] = []): Response {
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(JSON.stringify(data), { status, headers: h });
}

/** Error answer: a stable code for the screen and an English sentence (the storefront translates it). */
export function fail(status: number, error: string, message: string, extra: Record<string, unknown> = {}): Response {
  return json({ error, message, ...extra }, status);
}

export function redirect(location: string, cookies: string[] = []): Response {
  const h = new Headers({ location, 'cache-control': 'no-store' });
  for (const c of cookies) h.append('set-cookie', c);
  return new Response(null, { status: 302, headers: h });
}

/** Body bytes up to `max`; null when larger. Checked on the header first and again while reading, so a huge body is never buffered. */
export async function readBody(request: Request, max: number): Promise<Uint8Array | null> {
  const declared = Number(request.headers.get('content-length') ?? Number.NaN);
  if (Number.isFinite(declared) && declared > max) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const parts: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    parts.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.byteLength; }
  return out;
}

/** JSON object body, or null when it is not JSON, too large or not an object. */
export async function readJson(request: Request, max = 16_384): Promise<Record<string, unknown> | null> {
  if (!/^application\/json\b/i.test(request.headers.get('content-type') ?? '')) return null;
  const bytes = await readBody(request, max);
  if (!bytes) return null;
  try {
    const v: unknown = JSON.parse(new TextDecoder().decode(bytes));
    return typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Key for per-address limits: +tag removed and Gmail dots removed, because all those spellings reach the same inbox. */
export function emailKey(email: string): string {
  const at = email.lastIndexOf('@');
  let local = (email.slice(0, at).split('+')[0] ?? '') || email.slice(0, at);
  let domain = email.slice(at + 1);
  if (domain === 'googlemail.com') domain = 'gmail.com';
  if (domain === 'gmail.com') local = local.replace(/\./g, '');
  return `${local}@${domain}`;
}

/** Key for per-network limits: IPv4 as is; IPv6 cut to its /64, the block one home or phone line receives. */
export function ipKey(ip: string): string {
  const mapped = /^::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/i.exec(ip);
  if (mapped?.[1]) return mapped[1];
  if (!ip.includes(':')) return ip;
  const [head = '', tail = ''] = ip.split('::');
  const h = head ? head.split(':') : [];
  const t = tail ? tail.split(':') : [];
  const groups = ip.includes('::') ? [...h, ...Array<string>(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : ip.split(':');
  return `${groups.slice(0, 4).map(g => (g || '0').toLowerCase().replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/** a•••@example.com: enough for people to recognise their own address, not to read someone else's. */
export const maskEmail = (email: string): string => `${email.slice(0, 1)}•••${email.slice(email.indexOf('@'))}`;

export function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get('cookie') ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

/** Set-Cookie value. HttpOnly and SameSite=Lax always; Secure whenever the request came over https. */
export function cookie(request: Request, name: string, value: string, maxAgeSeconds: number, path = '/'): string {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${name}=${encodeURIComponent(value)}; Path=${path}; Max-Age=${Math.max(0, Math.floor(maxAgeSeconds))}; HttpOnly; SameSite=Lax${secure}`;
}

export const isLocal = (request: Request): boolean => ['localhost', '127.0.0.1', '[::1]'].includes(new URL(request.url).hostname);

export const clientIp = (request: Request): string =>
  request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? '0.0.0.0';

/** Public address of the site for links in e-mails; the request origin when SITE_URL is not set (local runs). */
export const siteUrl = (env: Env, request: Request): string => (env.SITE_URL || new URL(request.url).origin).replace(/\/+$/, '');

/** Only storefront hash routes may be a return address (no open redirect). */
export const safeNext = (v: unknown): string => (typeof v === 'string' && /^#\/[A-Za-z0-9/_-]{0,120}$/.test(v) ? v : '#/account');
