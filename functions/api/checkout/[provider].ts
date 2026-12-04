// Buy button: sends the browser to the platform checkout, prefilled with the signed-in e-mail so access unlocks by itself.
// Paying needs an account first: without a session the answer is the sign-in page, never the checkout.
import { getUser } from '../../_lib/account.ts';
import type { Env } from '../../_lib/env.ts';
import { consentedUtm, eventIdOf, trackCheckout, withUtm } from '../../_lib/meta.ts';
import { adapters } from '../../_lib/payments/index.ts';
import { fail, redirect, siteUrl } from '../../_lib/util.ts';

export const onRequestGet: PagesFunction<Env> = async ctx => {
  const id = String(ctx.params.provider);
  const adapter = Object.hasOwn(adapters, id) ? adapters[id] : undefined;
  if (!adapter) return fail(404, 'no_checkout', 'Checkout is not available yet.');
  const user = await getUser(ctx);
  if (!user) return redirect(`${siteUrl(ctx.env, ctx.request)}/#/account`);
  const query = new URL(ctx.request.url).searchParams;
  const builder = query.get('plan') === 'builder';
  const buyer = { id: user.id, email: user.email, name: user.name };
  const sub = builder ? adapter.builderCheckout?.(ctx.env, buyer) : null;
  const url = builder ? sub?.url
    : adapter.hasCheckout(ctx.env) ? await adapter.checkoutUrl(ctx.env, buyer, siteUrl(ctx.env, ctx.request)) : null;
  if (!url) return fail(404, 'no_checkout', 'Checkout is not available yet.');
  // Meta InitiateCheckout, only for an account with consent; runs after the answer, so the redirect never waits for it.
  // Value and currency are the ones of the platform that takes the payment (see trackCheckout for international checkout).
  ctx.waitUntil(trackCheckout(ctx.env, ctx.request, user.id, builder ? 'builder' : 'lifetime',
    builder ? sub?.price ?? null : adapter.price(ctx.env), adapter.currency, eventIdOf(query.get('eid'))));
  // Kiwify reads utm_source … utm_term as tracking parameters; they go only for an account with consent that has them stored.
  return redirect(adapter.id === 'kiwify' ? withUtm(url, await consentedUtm(ctx.env, user.id)) : url);
};
