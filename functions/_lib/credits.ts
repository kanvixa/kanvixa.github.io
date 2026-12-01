// Builder: 250 credits a week while a monthly charge is paid. Nothing is granted or expired by a job: the balance is
// worked out when asked, from the current charge and what was spent in its current week. Each charge has four weeks
// (the fourth runs to the end of the paid period), so a month is 1000 credits whatever its length.
import type { Env } from './env.ts';
import { nowIso } from './util.ts';

export const WEEKLY = 250;
/** Cost of an item by size. The storefront shows the same table (CREDITS in app.js). */
export const COSTS: Record<string, number> = { S: 10, M: 20, L: 40, XL: 75 };
/** Days a Builder charge stays valid past one month: Kiwify retries a failed renewal for 5 days. */
export const GRACE_DAYS = 5;

export const F = "'%Y-%m-%dT%H:%M:%fZ'"; // the format of toISOString, so text comparison is date comparison
const COST = `CASE i.tier ${Object.entries(COSTS).map(([t, c]) => `WHEN '${t}' THEN ${c}`).join(' ')} END`;
const WEEK = [7, 14, 21].map(d => `(?2 >= strftime(${F}, b.starts_at, '+${d} days'))`).join(' + ');
// ?1 user, ?2 now. No row = no paid Builder charge right now. Overlapping charges: the newest one counts.
const BALANCE = `SELECT ${WEEKLY} - COALESCE((SELECT -SUM(l.delta) FROM credit_ledger l
            WHERE l.user_id = ?1 AND l.reason = 'unlock'
              AND NOT EXISTS (SELECT 1 FROM entitlements x WHERE x.id = l.entitlement_id AND x.revoked_at IS NOT NULL) -- taken back with a refund: not spent
              AND l.created_at >= strftime(${F}, b.starts_at, '+' || (7 * (${WEEK})) || ' days')), 0) AS balance
       FROM entitlements b
      WHERE b.id = (SELECT id FROM entitlements WHERE user_id = ?1 AND kind = 'builder' AND revoked_at IS NULL
                       AND starts_at <= ?2 AND ends_at > ?2 ORDER BY starts_at DESC LIMIT 1)`;

/** Credits left this week, or null without a paid Builder charge. */
export async function balanceOf(env: Env, userId: string): Promise<number | null> {
  const row = await env.DB.prepare(BALANCE).bind(userId, nowIso()).first<{ balance: number }>();
  return row ? row.balance : null;
}

export type UnlockResult = { ok: true; balance: number; cost: number }
  | { ok: false; error: 'not_found' | 'already' | 'lifetime' | 'no_plan' | 'no_credits'; balance: number | null; cost: number | null };

/** Spends credits on one item's prompts. One batch = one transaction: the balance is checked inside the insert, so two
 *  requests at once cannot spend the same credits, and the ledger line exists only if the unlock does. */
export async function unlock(env: Env, userId: string, slug: string): Promise<UnlockResult> {
  const db = env.DB, now = nowIso(), id = crypto.randomUUID();
  const [made] = await db.batch([
    db.prepare(
      `INSERT INTO entitlements (id, user_id, kind, item_slug, source, granted_by, starts_at, created_at)
       SELECT ?4, ?1, 'item', i.slug, 'credits', 'credits', ?2, ?2 FROM items i
        WHERE i.slug = ?3 AND i.free = 0 AND i.status = 'published'
          AND NOT EXISTS (SELECT 1 FROM entitlements e WHERE e.user_id = ?1 AND e.kind = 'item' AND e.item_slug = ?3 AND e.revoked_at IS NULL)
          AND NOT EXISTS (SELECT 1 FROM entitlements e WHERE e.user_id = ?1 AND e.kind = 'lifetime' AND e.revoked_at IS NULL
                             AND e.starts_at <= ?2 AND (e.ends_at IS NULL OR e.ends_at > ?2))
          AND (${BALANCE}) >= ${COST}`,
    ).bind(userId, now, slug, id),
    db.prepare(
      `INSERT INTO credit_ledger (id, user_id, delta, reason, item_slug, entitlement_id, created_at)
       SELECT ?1, e.user_id, -(${COST}), 'unlock', i.slug, e.id, e.created_at
         FROM entitlements e JOIN items i ON i.slug = e.item_slug WHERE e.id = ?2`,
    ).bind(crypto.randomUUID(), id),
  ]);
  const balance = await balanceOf(env, userId);
  const item = await db.prepare(
    `SELECT ${COST} AS cost,
            EXISTS (SELECT 1 FROM entitlements e WHERE e.user_id = ?1 AND e.kind = 'item' AND e.item_slug = i.slug AND e.revoked_at IS NULL) AS has,
            EXISTS (SELECT 1 FROM entitlements e WHERE e.user_id = ?1 AND e.kind = 'lifetime' AND e.revoked_at IS NULL
                       AND e.starts_at <= ?2 AND (e.ends_at IS NULL OR e.ends_at > ?2)) AS lifetime
       FROM items i WHERE i.slug = ?3 AND i.free = 0 AND i.status = 'published'`,
  ).bind(userId, now, slug).first<{ cost: number | null; has: number; lifetime: number }>();
  const cost = item?.cost ?? null;
  if (made?.meta.changes === 1 && balance !== null && cost !== null) return { ok: true, balance, cost };
  const error = !item || cost === null ? 'not_found' : item.lifetime ? 'lifetime' : item.has ? 'already' : balance === null ? 'no_plan' : 'no_credits';
  return { ok: false, error, balance, cost };
}
