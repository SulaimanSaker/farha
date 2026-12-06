// What the dashboard's order endpoints send. Money is in fils, text in the requested
// language. For `DEMO` the personal fields are already masked or empty here, so that the
// real values never leave the API.
import type { OrderLineResponse, TrackedPayment } from '../../../orders/dto/responses.js';
import type { OrderStatus } from '../../../orders/order-limits.js';

export interface AdminOrderSummary {
  number: string;
  placedAt: string;
  /** The sender's name, masked for `DEMO`. Null once erased. */
  customer: string | null;
  totalFils: number;
  status: OrderStatus;
  payment: TrackedPayment;
  /** A payment that does not match, or a refund still to be sent. */
  needsPerson: boolean;
}

export interface AdminOrderListResponse {
  items: AdminOrderSummary[];
  total: number;
  page: number;
  pageSize: number;
  masked: boolean;
}

export interface AdminCustomer {
  senderName: string | null;
  senderEmail: string | null;
  recipientName: string | null;
  emirate: string | null;
  /** Null for `DEMO`, and once erased. */
  address: string | null;
}

export interface AdminOrderResponse {
  number: string;
  placedAt: string;
  status: OrderStatus;
  payment: TrackedPayment;
  needsPerson: boolean;
  totalFils: number;
  /** True for `DEMO`: names and email are cut short, and address and messages are empty. */
  masked: boolean;
  /** True once the order lost its personal data. */
  erased: boolean;
  customer: AdminCustomer;
  items: OrderLineResponse[];
  /** The status the next step makes, or null when there is none. */
  next: OrderStatus | null;
  canCancel: boolean;
}
