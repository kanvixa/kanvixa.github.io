// The signed-in person: account, plan, purchases and grants. PATCH saves the display name.
import { accountView, getUser } from '../_lib/account.ts';
import type { Env } from '../_lib/env.ts';
import { fail, json, readJson } from '../_lib/util.ts';

export const onRequestGet: PagesFunction<Env> = async ctx => {
  const user = await getUser(ctx);
  return json(user ? await accountView(ctx.env, user) : { user: null });
};

export const onRequestPatch: PagesFunction<Env> = async ctx => {
  const user = await getUser(ctx);
  if (!user) return fail(401, 'signin', 'Sign in to continue.');
  const body = await readJson(ctx.request);
  const name = typeof body?.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
  if (name.length < 1 || name.length > 80) return fail(400, 'bad_request', 'Enter a name between 1 and 80 characters.');
  await ctx.env.DB.prepare('UPDATE users SET name = ? WHERE id = ?').bind(name, user.id).run();
  return json(await accountView(ctx.env, { ...user, name }));
};
