import type { EntityManager } from '@mikro-orm/postgresql';
import { Payment } from './entities/index.js';
import type { PaymentGateway } from './payment-gateway.js';
import { tryRefund } from './settle-session.js';

/** Tries again the refunds that did not go through. Returns how many did now. */
export async function sendDueRefunds(
  em: EntityManager,
  gateway: PaymentGateway | null,
): Promise<number> {
  if (!gateway) return 0;
  const due = await em.find(
    Payment,
    { state: 'refund_due' },
    { fields: ['id'], orderBy: { id: 'asc' }, disableIdentityMap: true },
  );
  let sent = 0;
  for (const { id } of due) {
    if (await tryRefund(em, gateway, id)) sent += 1;
  }
  return sent;
}
