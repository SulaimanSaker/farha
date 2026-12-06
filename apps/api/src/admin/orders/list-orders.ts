import type { FilterQuery } from '@mikro-orm/core';
import type { EntityManager } from '@mikro-orm/postgresql';
import type { StaffRole } from '../../auth/auth-limits.js';
import type { Lang } from '../../catalog/dto/lang.query.js';
import { Order } from '../../orders/entities/index.js';
import { isOrderNumber } from '../../orders/order-number.js';
import { Payment } from '../../payments/entities/index.js';
import type { ListOrdersQuery, OrderFilter } from './dto/list-orders.query.js';
import type { AdminOrderListResponse, AdminOrderResponse } from './dto/responses.js';
import { orderNotFound } from './order-errors.js';
import { ATTENTION_STATES, isMasked, toAdminOrder, toSummary } from './to-admin-order.js';

export const PAGE_SIZE = 20;

// What an order number is made of. Anything else in a search cannot be part of one.
const NUMBER_CHARACTERS = /^[0-9A-Z-]+$/;

async function filterOf(
  em: EntityManager,
  status: OrderFilter | undefined,
  search: string | null | undefined,
): Promise<FilterQuery<Order> | null> {
  const filter: FilterQuery<Order> = {};
  if (status === 'attention') {
    const flagged = await em.find(
      Payment,
      { state: { $in: ATTENTION_STATES } },
      { fields: ['order'], disableIdentityMap: true },
    );
    filter.id = { $in: flagged.map((payment) => payment.order.id) };
  } else if (status) {
    filter.status = status;
  }
  // The order number is all there is to search, so that a search cannot be used to
  // find out a name, an email or an address that `DEMO` does not see.
  const wanted = search?.replace(/\s+/g, '').toUpperCase();
  if (wanted) {
    // Null: nothing can match. A `%` or `_` is never taken as a pattern.
    if (!NUMBER_CHARACTERS.test(wanted)) return null;
    filter.number = { $like: `%${wanted}%` };
  }
  return filter;
}

export async function listOrders(
  em: EntityManager,
  { status, search, page }: ListOrdersQuery,
  role: StaffRole,
): Promise<AdminOrderListResponse> {
  const filter = await filterOf(em, status, search);
  if (!filter) return { items: [], total: 0, page, pageSize: PAGE_SIZE, masked: isMasked(role) };
  const [orders, total] = await em.findAndCount(Order, filter, {
    orderBy: { createdAt: 'desc', id: 'desc' },
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
  });
  const payments = await em.find(Payment, { order: { $in: orders.map((order) => order.id) } });
  const pageOf = new Map(payments.map((payment) => [payment.order.id, payment.state]));
  return {
    items: orders.map((order) => toSummary(order, pageOf.get(order.id) ?? null, role)),
    total,
    page,
    pageSize: PAGE_SIZE,
    masked: isMasked(role),
  };
}

export async function viewOrderForStaff(
  em: EntityManager,
  number: string,
  lang: Lang,
  role: StaffRole,
): Promise<AdminOrderResponse> {
  const wanted = number.trim().toUpperCase();
  const order = isOrderNumber(wanted)
    ? await em.findOne(Order, { number: wanted }, { populate: ['items'] })
    : null;
  if (!order) throw orderNotFound();
  const payment = await em.findOne(Payment, { order });
  return toAdminOrder(order, payment?.state ?? null, lang, role);
}
