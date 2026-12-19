import { createHash } from 'node:crypto';
import { lt, sql } from 'drizzle-orm';
import { getDb } from './index';
import { rateLimits } from './schema/rate-limits';

/*
 * Fixed-window rate limits in Postgres: "at most `max` per `windowSeconds`" for a key such
 * as one IP address or one email. The count and the window are updated in one statement,
 * so parallel requests can't slip past each other.
 */

export interface Limit {
  /** What's counted, e.g. "login-ip". Part of the key, so limits don't share counts. */
  name: string;
  max: number;
  windowSeconds: number;
}

/** The stored key: the limit's name and a hash of the value, so no email or IP is stored. */
const keyFor = (limit: Limit, value: string) => `${limit.name}:${createHash('sha256').update(value.trim().toLowerCase()).digest('base64url')}`;

/** Counts one hit for `value`; `limited` once it's past the limit for this window. */
export async function hitLimit(limit: Limit, value: string) {
  const db = getDb();
  const expired = sql`${rateLimits.resetAt} <= now()`;
  const [row] = await db
    .insert(rateLimits)
    .values({ key: keyFor(limit, value), count: 1, resetAt: sql`now() + make_interval(secs => ${limit.windowSeconds})` })
    .onConflictDoUpdate({
      target: rateLimits.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimits.count} + 1 end`,
        resetAt: sql`case when ${expired} then excluded.reset_at else ${rateLimits.resetAt} end`,
      },
    })
    .returning({ count: rateLimits.count });
  // Now and then, clear out windows that ended a day ago, so the table stays small.
  if (Math.random() < 0.02) await db.delete(rateLimits).where(lt(rateLimits.resetAt, sql`now() - interval '1 day'`));
  return { limited: row!.count > limit.max };
}

/** Whether `value` is already at the limit, without counting a hit. */
export async function atLimit(limit: Limit, value: string) {
  const [row] = await getDb()
    .select({ count: rateLimits.count })
    .from(rateLimits)
    .where(sql`${rateLimits.key} = ${keyFor(limit, value)} and ${rateLimits.resetAt} > now()`);
  return (row?.count ?? 0) >= limit.max;
}

/** Starts `value`'s count over, e.g. after a successful sign-in. */
export async function clearLimit(limit: Limit, value: string) {
  await getDb().delete(rateLimits).where(sql`${rateLimits.key} = ${keyFor(limit, value)}`);
}
