// Grants Lifetime by hand (gift, support case, buyer who paid with another e-mail). Creates the account when needed.
import { requireAdmin, upsertUser } from '../../_lib/account.ts';
import type { Env } from '../../_lib/env.ts';
import { fail, json, normalizeEmail, nowIso, readJson } from '../../_lib/util.ts';

export const onRequestPost: PagesFunction<Env> = async ctx => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const body = await readJson(ctx.request);
  const email = normalizeEmail(body?.email);
  if (!email) return fail(400, 'invalid_email', 'Enter a valid e-mail address.');
  const note = typeof body?.note === 'string' && body.note.trim() ? body.note.trim().slice(0, 200) : null;
  const user = await upsertUser(ctx.env, email, null);
  const now = nowIso();
  const existing = await ctx.env.DB.prepare(
    `SELECT id FROM entitlements WHERE user_id = ? AND kind = 'lifetime' AND source = 'admin' AND revoked_at IS NULL LIMIT 1`,
  ).bind(user.id).first<{ id: string }>();
  if (existing) return json({ ok: true, entitlementId: existing.id, already: true });
  const id = crypto.randomUUID();
  await ctx.env.DB.batch([
    ctx.env.DB.prepare(
      `INSERT INTO entitlements (id, user_id, kind, source, note, granted_by, starts_at, created_at)
       VALUES (?, ?, 'lifetime', 'admin', ?, ?, ?, ?)`,
    ).bind(id, user.id, note, admin.email, now, now),
    ctx.env.DB.prepare('INSERT INTO admin_log (admin_email, action, target, detail, created_at) VALUES (?, ?, ?, ?, ?)')
      .bind(admin.email, 'grant', email, note, now),
  ]);
  return json({ ok: true, entitlementId: id });
};
