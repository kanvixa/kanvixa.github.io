// Buy button: sends the browser to the platform checkout, prefilled with the signed-in e-mail so access unlocks by itself.
// Paying needs an account first: without a session the answer is the sign-in page, never the checkout.
import { getUser } from '../../_lib/account.ts';
import type { Env } from '../../_lib/env.ts';
import { adapters } from '../../_lib/payments/index.ts';
import { fail, redirect, siteUrl } from '../../_lib/util.ts';

export const onRequestGet: PagesFunction<Env> = async ctx => {
  const id = String(ctx.params.provider);
  const adapter = Object.hasOwn(adapters, id) ? adapters[id] : undefined;
  if (!adapter) return fail(404, 'no_checkout', 'Checkout is not available yet.');
  const user = await getUser(ctx);
  if (!user) return redirect(`${siteUrl(ctx.env, ctx.request)}/#/account`);
  if (new URL(ctx.request.url).searchParams.get('plan') === 'builder') {
    const b = adapter.builderCheckout?.(ctx.env, user ? { id: user.id, email: user.email, name: user.name } : null);
    return b ? redirect(b.url) : fail(404, 'no_checkout', 'Checkout is not available yet.');
  }
  if (!adapter.hasCheckout(ctx.env)) return fail(404, 'no_checkout', 'Checkout is not available yet.');
  const url = await adapter.checkoutUrl(ctx.env, user ? { id: user.id, email: user.email, name: user.name } : null, siteUrl(ctx.env, ctx.request));
  return url ? redirect(url) : fail(404, 'no_checkout', 'Checkout is not available yet.');
};
