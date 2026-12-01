// Revokes one grant (by hand or from a purchase). The purchase record itself stays as the platform reported it.
import { requireAdmin } from '../../_lib/account.ts';
import type { Env } from '../../_lib/env.ts';
import { fail, json, nowIso, readJson } from '../../_lib/util.ts';

export const onRequestPost: PagesFunction<Env> = async ctx => {
  const admin = await requireAdmin(ctx);
  if (admin instanceof Response) return admin;
  const body = await readJson(ctx.request);
  const id = typeof body?.entitlementId === 'string' ? body.entitlementId : '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return fail(400, 'bad_request', 'Choose the grant to revoke.');
  const reason = typeof body?.reason === 'string' && body.reason.trim() ? body.reason.trim().slice(0, 200) : 'revoked by an administrator';
  const now = nowIso();
  const [res] = await ctx.env.DB.batch([
    ctx.env.DB.prepare('UPDATE entitlements SET revoked_at = ?, revoked_by = ?, revoke_reason = ? WHERE id = ? AND revoked_at IS NULL')
      .bind(now, admin.email, reason, id),
    ctx.env.DB.prepare(
      `INSERT INTO admin_log (admin_email, action, target, detail, created_at)
       SELECT ?, 'revoke', ?, ?, ? WHERE changes() > 0`,
    ).bind(admin.email, id, reason, now),
  ]);
  if (!res?.meta.changes) return fail(404, 'not_found', 'This grant does not exist or was already revoked.');
  return json({ ok: true });
};
