import type { EntityManager } from '@mikro-orm/postgresql';
import { SHOP_TIME_ZONE } from '../admin/stats/stats-window.js';

/**
 * Counts one message of today, unless the day is full. One statement, so that requests at
 * the same moment cannot pass the limit. `limit` is at least 1.
 */
export async function countMessage(
  em: EntityManager,
  limit: number,
  now = new Date(),
): Promise<boolean> {
  const rows = await em.getConnection().execute<unknown[]>(
    `insert into farfoor_usage (day, messages, created_at, updated_at)
     values ((?::timestamptz at time zone '${SHOP_TIME_ZONE}')::date, 1, ?, ?)
     on conflict (day) do update
       set messages = farfoor_usage.messages + 1, updated_at = excluded.updated_at
       where farfoor_usage.messages < ?
     returning messages`,
    [now, now, now, limit],
  );
  return rows.length > 0;
}
