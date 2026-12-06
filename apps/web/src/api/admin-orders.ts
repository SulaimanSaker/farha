// Reading orders for the dashboard, from the server only.
import type { Locale } from '../i18n/config';
import { type Order, type OrderLine } from './orders';
import { type Read, readAsStaff } from './admin-read';

// These copy the API's response shapes (apps/api/src/admin/orders/dto/responses.ts).
export type OrderStatus = Order['status'];
/** `attention`: the orders that need a person. */
export type OrderFilter = OrderStatus | 'attention';
export type AdminPayment = Order['paymentStatus'] | 'refunding' | 'review';

export interface AdminOrderSummary {
  number: string;
  placedAt: string;
  customer: string | null;
  totalFils: number;
  status: OrderStatus;
  payment: AdminPayment;
  needsPerson: boolean;
}

export interface AdminOrderList {
  items: AdminOrderSummary[];
  total: number;
  page: number;
  pageSize: number;
  masked: boolean;
}

export interface AdminOrder {
  number: string;
  placedAt: string;
  status: OrderStatus;
  payment: AdminPayment;
  needsPerson: boolean;
  totalFils: number;
  masked: boolean;
  erased: boolean;
  customer: {
    senderName: string | null;
    senderEmail: string | null;
    recipientName: string | null;
    emirate: string | null;
    address: string | null;
  };
  items: OrderLine[];
  next: OrderStatus | null;
  canCancel: boolean;
}

export interface OrdersQuery {
  status?: OrderFilter;
  search: string;
  page: number;
}

export function getAdminOrders(
  token: string,
  { status, search, page }: OrdersQuery,
  locale: Locale,
): Promise<Read<AdminOrderList>> {
  const params = new URLSearchParams({ lang: locale, page: String(page) });
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  return readAsStaff(`/admin/orders?${params}`, token);
}

export function getAdminOrder(
  token: string,
  number: string,
  locale: Locale,
): Promise<Read<AdminOrder>> {
  // The same check as the API's, so that nothing else is ever put into the address.
  return /^FR-[0-9A-HJKMNP-TV-Z]{10}$/.test(number)
    ? readAsStaff(`/admin/orders/${number}?lang=${locale}`, token)
    : Promise.resolve({ kind: 'not-found' });
}
