// Builder: spend this week's credits to open one item's prompts for good.
import { getUser } from '../../../_lib/account.ts';
import { unlock } from '../../../_lib/credits.ts';
import type { Env } from '../../../_lib/env.ts';
import { fail, json } from '../../../_lib/util.ts';

const ANSWER = {
  not_found: [404, 'Unknown item.'],
  already: [409, 'This item is already unlocked.'],
  lifetime: [409, 'Your Lifetime access already opens this item.'],
  no_plan: [403, 'Credits come with the Builder plan.'],
  no_credits: [402, 'Not enough credits this week.'],
} as const;

export const onRequestPost: PagesFunction<Env> = async ctx => {
  const user = await getUser(ctx);
  if (!user) return fail(401, 'signin', 'Sign in to unlock this item.');
  const slug = String(ctx.params.slug);
  if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(slug)) return fail(404, 'not_found', 'Unknown item.');
  const r = await unlock(ctx.env, user.id, slug);
  if (r.ok) return json({ ok: true, slug, cost: r.cost, balance: r.balance });
  const [status, message] = ANSWER[r.error];
  return fail(status, r.error === 'not_found' ? 'not_found' : `unlock_${r.error}`, message, { balance: r.balance, cost: r.cost });
};
