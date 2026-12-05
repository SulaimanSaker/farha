// What the checkout and order endpoints send. Text is in the requested language and money
// is in fils. No names, emails or addresses are sent back.
import type { OrderStatus, PaymentStatus } from '../order-limits.js';

export interface OrderLineResponse {
  slug: string;
  name: string;
  /** Null when the gift comes in one variant only. */
  variantName: string | null;
  priceFils: number;
  wrap: { name: string; priceFils: number } | null;
  message: string | null;
  quantity: number;
  totalFils: number;
}

export interface OrderResponse {
  number: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  placedAt: string;
  /** Until when the stock is held, while the order is placed and unpaid. */
  holdExpiresAt: string;
  totalFils: number;
  items: OrderLineResponse[];
}

/**
 * What can be done about paying: `ready` to pay now; `unavailable`, as payments are off;
 * `refunding` money that came too late; `review`, as a payment did not match and a person
 * has to look; `none`.
 */
export type PaymentStep = 'ready' | 'unavailable' | 'refunding' | 'review' | 'none';

/** What reading an order sends. */
export interface OrderViewResponse extends OrderResponse {
  payment: PaymentStep;
}

/** What became of the money, as tracking shows it. */
export type TrackedPayment = PaymentStatus | 'refunding' | 'review';

/**
 * What tracking by number and email sends: no names, address or card messages, as anyone
 * who has both values sees it.
 */
export interface TrackedOrderResponse {
  number: string;
  status: OrderStatus;
  payment: TrackedPayment;
  /** Whether the browser that ordered can still pay. Tracking itself never can. */
  payable: boolean;
  totalFils: number;
  items: Pick<OrderLineResponse, 'name' | 'variantName' | 'wrap' | 'quantity' | 'totalFils'>[];
}
