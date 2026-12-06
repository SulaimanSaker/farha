import { EntityManager } from '@mikro-orm/postgresql';
import { Inject, Injectable } from '@nestjs/common';
import type { StaffRole } from '../../auth/auth-limits.js';
import type { Lang } from '../../catalog/dto/lang.query.js';
import { PAYMENTS, type Payments } from '../../payments/payment-gateway.js';
import { advanceOrder } from './advance-order.js';
import { cancelOrderByStaff } from './cancel-order-by-staff.js';
import type { ListOrdersQuery } from './dto/list-orders.query.js';
import type { AdminOrderListResponse, AdminOrderResponse } from './dto/responses.js';
import type { OrderStatus } from '../../orders/order-limits.js';
import { listOrders, viewOrderForStaff } from './list-orders.js';

@Injectable()
export class AdminOrdersService {
  constructor(
    private readonly em: EntityManager,
    @Inject(PAYMENTS) private readonly payments: Payments | null,
  ) {}

  list(query: ListOrdersQuery, role: StaffRole): Promise<AdminOrderListResponse> {
    return listOrders(this.em.fork(), query, role);
  }

  find(number: string, lang: Lang, role: StaffRole): Promise<AdminOrderResponse> {
    return viewOrderForStaff(this.em.fork(), number, lang, role);
  }

  async advance(
    number: string,
    from: OrderStatus,
    lang: Lang,
    role: StaffRole,
  ): Promise<AdminOrderResponse> {
    await advanceOrder(this.em, number.trim().toUpperCase(), from);
    return this.find(number, lang, role);
  }

  async cancel(number: string, lang: Lang, role: StaffRole): Promise<AdminOrderResponse> {
    await cancelOrderByStaff(this.em, this.payments, number.trim().toUpperCase());
    return this.find(number, lang, role);
  }
}
