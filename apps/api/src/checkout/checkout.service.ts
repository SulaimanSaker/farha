import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import { HttpStatus, Injectable } from '@nestjs/common';
import { cartExpiry } from '../cart/cart-limits.js';
import { lineProblem, lineTotalFils } from '../cart/cart-rules.js';
import { CartItem } from '../cart/entities/index.js';
import { findCart } from '../cart/find-cart.js';
import { quantityOfVariant } from '../cart/to-response.js';
import type { Lang } from '../catalog/dto/lang.query.js';
import { ProductVariant } from '../catalog/entities/index.js';
import { apiError } from '../common/api-error.js';
import type { OrderResponse } from '../orders/dto/responses.js';
import { Order, OrderItem } from '../orders/entities/index.js';
import { HOLD_MINUTES } from '../orders/order-limits.js';
import { newOrderNumber } from '../orders/order-number.js';
import { toOrder } from '../orders/to-response.js';
import type { CheckoutBody } from './dto/checkout.body.js';

const conflict = (code: string, message: string, details: object = {}) =>
  apiError(HttpStatus.CONFLICT, code, message, details);

@Injectable()
export class CheckoutService {
  constructor(private readonly em: EntityManager) {}

  /**
   * Turns the box into an order and holds its stock, all in one transaction. Nothing
   * changes if any part is refused. A box that already is an order answers with it.
   */
  checkout(token: string | undefined, body: CheckoutBody, lang: Lang): Promise<OrderResponse> {
    return this.em.transactional(async (tx) => {
      // The lock makes a second submit wait, then find the order the first one made.
      const cart = await findCart(tx, token, { lock: true, orderedToo: true });
      if (cart?.order) {
        const made = await tx.findOneOrFail(Order, cart.order.id, { populate: ['items'] });
        return toOrder(made, lang);
      }

      const items = cart ? await loadLockedItems(tx, cart.id) : [];
      if (!cart || items.length === 0) throw conflict('CART_EMPTY', 'The gift box is empty');
      requireAvailable(items);

      const totalFils = items.reduce(
        (sum, item) =>
          sum +
          lineTotalFils(item.variant.product.priceFils, item.wrap?.priceFils ?? 0, item.quantity),
        0,
      );
      if (totalFils !== body.expectedTotalFils) {
        throw conflict('TOTAL_CHANGED', 'The total has changed', { totalFils });
      }

      for (const item of items) item.variant.stock -= item.quantity;
      const order = createOrder(tx, body, lang, totalFils);
      for (const item of items) copyToOrder(tx, order, item);
      cart.order = order;
      // The order is read through its box, so the box lasts as long from now.
      cart.expiresAt = cartExpiry();
      await tx.flush();

      return toOrder(order, lang);
    });
  }
}

/**
 * The lines of the box, with their variants locked until the transaction ends. Always in
 * the same order, so that two checkouts cannot wait for each other for ever. The stock
 * is read after the lock.
 */
async function loadLockedItems(em: EntityManager, cartId: number): Promise<CartItem[]> {
  const items = await em.find(CartItem, { cart: cartId }, { orderBy: { id: 'asc' } });
  await em.find(
    ProductVariant,
    { id: { $in: items.map((item) => item.variant.id) } },
    { orderBy: { id: 'asc' }, lockMode: LockMode.PESSIMISTIC_WRITE },
  );
  await em.populate(items, ['variant.product.variants', 'wrap']);
  return items;
}

/** Names each line that cannot be ordered, and why. */
function requireAvailable(items: CartItem[]): void {
  const lines = items.flatMap((item) => {
    const problem = lineProblem({
      productIsActive: item.variant.product.isActive,
      wrapIsActive: item.wrap?.isActive ?? null,
      stock: item.variant.stock,
      wanted: quantityOfVariant(items, item.variant.id),
    });
    return problem ? [{ id: item.id, problem }] : [];
  });
  if (lines.length > 0) {
    throw conflict('CART_NOT_AVAILABLE', 'Some gifts cannot be ordered', { lines });
  }
}

function createOrder(em: EntityManager, body: CheckoutBody, lang: Lang, totalFils: number): Order {
  const { senderName, senderEmail, recipientName, emirate, address } = body;
  return em.create(Order, {
    number: newOrderNumber(),
    language: lang,
    senderName,
    senderEmail,
    recipientName,
    emirate,
    address,
    totalFils,
    status: 'placed',
    paymentStatus: 'unpaid',
    holdExpiresAt: new Date(Date.now() + HOLD_MINUTES * 60_000),
  });
}

function copyToOrder(em: EntityManager, order: Order, item: CartItem): void {
  const { variant, wrap } = item;
  const { product } = variant;
  const hasChoice = product.variants.length > 1;
  order.items.add(
    em.create(OrderItem, {
      order,
      variant,
      productSlug: product.slug,
      sku: variant.sku,
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      variantNameEn: hasChoice ? variant.nameEn : null,
      variantNameAr: hasChoice ? variant.nameAr : null,
      priceFils: product.priceFils,
      wrapNameEn: wrap?.nameEn ?? null,
      wrapNameAr: wrap?.nameAr ?? null,
      wrapPriceFils: wrap?.priceFils ?? 0,
      cardMessage: item.cardMessage ?? null,
      quantity: item.quantity,
    }),
  );
}
