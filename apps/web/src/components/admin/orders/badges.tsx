import type { AdminPayment, OrderStatus } from '../../../api/admin-orders';
import type { Dictionary } from '../../../i18n/dictionaries/en';

const BADGE = 'inline-flex min-h-8 items-center rounded-full px-3 text-sm font-bold';

// Words always come with the color, so that color is never the only sign.
const STATUS_COLOR: Record<OrderStatus, string> = {
  placed: 'bg-sunny',
  packed: 'bg-sunny',
  shipped: 'bg-sunny',
  delivered: 'bg-mint',
  cancelled: 'bg-plum text-cream',
};

export function StatusBadge({ status, text }: { status: OrderStatus; text: Dictionary }) {
  return <span className={`${BADGE} ${STATUS_COLOR[status]}`}>{text.orderStatuses[status]}</span>;
}

export function PaymentBadge({ payment, text }: { payment: AdminPayment; text: Dictionary }) {
  const color = payment === 'paid' || payment === 'refunded' ? 'bg-mint' : 'bg-white border-2';
  return (
    <span className={`${BADGE} border-plum ${color}`}>{text.adminPaymentStates[payment]}</span>
  );
}

/** For an order that waits for a person. The words say why, in the order's page. */
export function NeedsPersonMark({ text }: { text: Dictionary }) {
  return <span className={`${BADGE} bg-coral`}>{text.needsPersonMark}</span>;
}
