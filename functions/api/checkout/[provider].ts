// Buy button: sends the browser to the platform checkout, prefilled with the signed-in e-mail so access unlocks by itself.
// Paying needs an account first: without a session the answer is the sign-in page, never the checkout.
import { getUser } from '../../_lib/account.ts';
import type { Env } from '../../_lib/env.ts';
import { eventIdOf, trackCheckout } from '../../_lib/meta.ts';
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
  const url = builder ? adapter.builderCheckout?.(ctx.env, buyer)?.url
    : adapter.hasCheckout(ctx.env) ? await adapter.checkoutUrl(ctx.env, buyer, siteUrl(ctx.env, ctx.request)) : null;
  if (!url) return fail(404, 'no_checkout', 'Checkout is not available yet.');
  // Meta InitiateCheckout, only for an account with consent; runs after the answer, so the redirect never waits for it.
  ctx.waitUntil(trackCheckout(ctx.env, ctx.request, user.id, builder ? 'Builder' : 'Lifetime', eventIdOf(query.get('eid'))));
  return redirect(url);
};
