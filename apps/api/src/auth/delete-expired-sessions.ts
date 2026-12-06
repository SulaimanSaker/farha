import type { EntityManager } from '@mikro-orm/postgresql';
import { StaffSession } from './entities/index.js';

/** An ended session is already refused. This only removes its row. */
export function deleteExpiredSessions(em: EntityManager, now: Date): Promise<number> {
  return em.nativeDelete(StaffSession, { expiresAt: { $lte: now } });
}
