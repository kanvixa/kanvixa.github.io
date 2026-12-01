import { requireAdmin } from '../../_lib/account.ts';
import { likeOf, limitOf } from '../../_lib/admin.ts';
import type { Env } from '../../_lib/env.ts';
import { json, nowIso } from '../../_lib/util.ts';

interface Row { id: string; email: string; name: string | null; createdAt: string; lastLoginAt: string | null }
interface Grant { id: string; userId: string; kind: string; source: string; startsAt: string; note: string | null }

export const onRequestGet: PagesFunction<Env> = async ctx => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const url = new URL(ctx.request.url);
  const q = (url.searchParams.get('q') ?? '').trim().toLowerCase().slice(0, 120);
  const users = await ctx.env.DB.prepare(
    `SELECT id, email, name, created_at AS createdAt, last_login_at AS lastLoginAt FROM users
      WHERE ?1 = '' OR email LIKE ?2 ESCAPE '\\' OR lower(COALESCE(name, '')) LIKE ?2 ESCAPE '\\'
      ORDER BY created_at DESC LIMIT ?3`,
  ).bind(q, likeOf(q), limitOf(url)).all<Row>();
  const ids = users.results.map(u => u.id);
  const now = nowIso();
  const grants = ids.length ? await ctx.env.DB.prepare(
    `SELECT id, user_id AS userId, kind, source, starts_at AS startsAt, note FROM entitlements
      WHERE user_id IN (SELECT value FROM json_each(?1)) AND revoked_at IS NULL AND (ends_at IS NULL OR ends_at > ?2)
      ORDER BY created_at`,
  ).bind(JSON.stringify(ids), now).all<Grant>() : { results: [] as Grant[] };
  const byUser = new Map<string, Grant[]>();
  for (const g of grants.results) byUser.set(g.userId, [...(byUser.get(g.userId) ?? []), g]);
  return json({
    users: users.results.map(u => {
      const gs = byUser.get(u.id) ?? [];
      const plan = gs.some(g => g.kind === 'lifetime') ? 'lifetime' : gs.some(g => g.kind === 'builder') ? 'builder' : 'free';
      return { ...u, plan, grants: gs.map(({ userId: _u, ...g }) => g) };
    }),
  });
};
