// Turns an order, with its items loaded, into the API's response.
import { lineTotalFils } from '../cart/cart-rules.js';
import type { Lang } from '../catalog/dto/lang.query.js';
import type { OrderLineResponse, OrderResponse } from './dto/responses.js';
import type { Order, OrderItem } from './entities/index.js';

function toLine(item: OrderItem, lang: Lang): OrderLineResponse {
  const arabic = lang === 'ar';
  const wrapName = arabic ? item.wrapNameAr : item.wrapNameEn;
  return {
    slug: item.productSlug,
    name: arabic ? item.nameAr : item.nameEn,
    variantName: (arabic ? item.variantNameAr : item.variantNameEn) ?? null,
    priceFils: item.priceFils,
    wrap: wrapName ? { name: wrapName, priceFils: item.wrapPriceFils } : null,
    message: item.cardMessage ?? null,
    quantity: item.quantity,
    totalFils: lineTotalFils(item.priceFils, item.wrapPriceFils, item.quantity),
  };
}

export function toOrder(order: Order, lang: Lang): OrderResponse {
  return {
    number: order.number,
    status: order.status,
    paymentStatus: order.paymentStatus,
    placedAt: order.createdAt.toISOString(),
    holdExpiresAt: order.holdExpiresAt.toISOString(),
    totalFils: order.totalFils,
    items: order.items
      .getItems()
      .sort((a, b) => a.id - b.id)
      .map((item) => toLine(item, lang)),
  };
}
