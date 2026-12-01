// Sign in with Google: authorization code flow with state, nonce and PKCE, done on the server.
// The id_token comes straight from Google's token endpoint over TLS with our client secret, so its claims are checked
// (issuer, audience, expiry, nonce, verified e-mail) without fetching Google's signing keys (OpenID Connect Core 3.1.3.7).
import type { Env } from './env.ts';
import { b64url } from './crypto.ts';

export const OAUTH_COOKIE = 'alh_oauth';
export const OAUTH_PATH = '/api/auth/google';
export const authUrl = (env: Env): string => env.GOOGLE_AUTH_URL || 'https://accounts.google.com/o/oauth2/v2/auth';
export const tokenUrl = (env: Env): string => env.GOOGLE_TOKEN_URL || 'https://oauth2.googleapis.com/token';
export const callbackUrl = (request: Request): string => `${new URL(request.url).origin}${OAUTH_PATH}/callback`;

/** Cookie value carrying the flow: state.nonce.verifier.next (next in base64url). */
export const packFlow = (state: string, nonce: string, verifier: string, next: string): string =>
  [state, nonce, verifier, b64url(new TextEncoder().encode(next))].join('.');

export function unpackFlow(v: string | null): { state: string; nonce: string; verifier: string; next: string } | null {
  const p = (v ?? '').split('.');
  if (p.length !== 4 || p.some(x => !/^[A-Za-z0-9_-]+$/.test(x ?? ''))) return null;
  const [state = '', nonce = '', verifier = '', next = ''] = p;
  try {
    return { state, nonce, verifier, next: new TextDecoder().decode(fromB64url(next)) };
  } catch {
    return null;
  }
}

function fromB64url(s: string): Uint8Array {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '='));
  return Uint8Array.from(b, c => c.charCodeAt(0));
}

export interface GoogleClaims { sub: string; email: string; emailVerified: boolean; name: string | null; nonce: string | null; iss: string; aud: string; exp: number }

/** Payload of a JWT, without signature checking (see the note at the top). */
export function readIdToken(idToken: string): GoogleClaims | null {
  const part = idToken.split('.')[1];
  if (!part) return null;
  try {
    const c: unknown = JSON.parse(new TextDecoder().decode(fromB64url(part)));
    if (typeof c !== 'object' || c === null) return null;
    const o = c as Record<string, unknown>;
    const aud = Array.isArray(o.aud) ? String(o.aud[0] ?? '') : String(o.aud ?? '');
    return {
      sub: String(o.sub ?? ''),
      email: String(o.email ?? ''),
      emailVerified: o.email_verified === true || o.email_verified === 'true',
      name: typeof o.name === 'string' ? o.name : null,
      nonce: typeof o.nonce === 'string' ? o.nonce : null,
      iss: String(o.iss ?? ''),
      aud,
      exp: Number(o.exp ?? 0),
    };
  } catch {
    return null;
  }
}
