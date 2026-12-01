// Start of "Continue with Google": sends the browser to Google with state, nonce and PKCE kept in a 10-minute cookie.
import type { Env } from '../../../_lib/env.ts';
import { pkceChallenge, randomToken } from '../../../_lib/crypto.ts';
import { OAUTH_COOKIE, OAUTH_PATH, authUrl, callbackUrl, packFlow } from '../../../_lib/google.ts';
import { cookie, fail, redirect, safeNext } from '../../../_lib/util.ts';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  if (!env.GOOGLE_CLIENT_ID || !env.GOOGLE_CLIENT_SECRET) return fail(503, 'google_off', 'Google sign-in is not available yet.');
  const next = safeNext(new URL(request.url).searchParams.get('next'));
  const state = randomToken(24);
  const nonce = randomToken(24);
  const verifier = randomToken(48);
  const to = new URL(authUrl(env));
  to.search = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID,
    redirect_uri: callbackUrl(request),
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: await pkceChallenge(verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return redirect(to.toString(), [cookie(request, OAUTH_COOKIE, packFlow(state, nonce, verifier, next), 600, OAUTH_PATH)]);
};
