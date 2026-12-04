// The cookie notice, for a signed-in person: stores the choice on the account. Only accounts with consent = true ever
// have a server event sent to Meta (functions/_lib/meta.ts); consent = false clears what was stored and drops the
// account's events that were still waiting to be sent. Body: { consent, fbp?, fbc?, eid?, utm? } (eid is accepted and
// no longer used: CompleteRegistration has the fixed event id 'reg-<account id>').
import { getUser } from '../../_lib/account.ts';
import type { Env } from '../../_lib/env.ts';
import { parseConsent, saveConsent } from '../../_lib/meta.ts';
import { fail, json, readJson } from '../../_lib/util.ts';

export const onRequestPost: PagesFunction<Env> = async ctx => {
  const user = await getUser(ctx);
  if (!user) return fail(401, 'signin', 'Sign in to continue.');
  const body = await readJson(ctx.request);
  const choice = parseConsent(body);
  if (!choice) return fail(400, 'bad_request', 'Send consent as true or false.');
  const registration = await saveConsent(ctx.env, ctx.request, user, choice);
  if (registration) ctx.waitUntil(registration());
  return json({ ok: true });
};
