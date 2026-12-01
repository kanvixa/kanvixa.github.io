// What the storefront may show: sign-in options and buy buttons. No secrets.
import { isOn } from '../_lib/env.ts';
import type { Env } from '../_lib/env.ts';
import { mailReady } from '../_lib/mail.ts';
import { adapterList } from '../_lib/payments/index.ts';
import { isLocal, json } from '../_lib/util.ts';

export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const mail = mailReady(env);
  return json({
    mail,
    devLinks: !mail && isOn(env.DEV_LOGIN_LINKS) && isLocal(request),
    google: !!(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
    checkout: adapterList.filter(a => a.hasCheckout(env)).map(a => ({ provider: a.id, currency: a.currency, price: a.price(env) })),
    builder: adapterList.flatMap(a => { const b = a.builderCheckout?.(env, null); return b ? [{ provider: a.id, currency: a.currency, price: b.price }] : []; }),
  });
};
