import { LockMode } from '@mikro-orm/core';
import { EntityManager } from '@mikro-orm/postgresql';
import { HttpStatus, Injectable } from '@nestjs/common';
import type { Lang } from '../catalog/dto/lang.query.js';
import { GiftWrap, ProductVariant } from '../catalog/entities/index.js';
import { apiError } from '../common/api-error.js';
import { CART_DAYS, MAX_LINES, MAX_QUANTITY_PER_LINE } from './cart-limits.js';
import { type LineProblem, lineProblem } from './cart-rules.js';
import { hashCartToken, isCartToken, newCartToken } from './cart-token.js';
import type { AddItemBody } from './dto/add-item.body.js';
import type { CartResponse } from './dto/responses.js';
import { Cart, CartItem } from './entities/index.js';
import { quantityOfVariant, toCart } from './to-response.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const ITEM_ID = /^[1-9]\d{0,8}$/;

const giftNotFound = () => apiError(HttpStatus.NOT_FOUND, 'GIFT_NOT_FOUND', 'Gift not found');
const wrapNotFound = () => apiError(HttpStatus.NOT_FOUND, 'WRAP_NOT_FOUND', 'Gift wrap not found');
const itemNotFound = () =>
  apiError(HttpStatus.NOT_FOUND, 'CART_ITEM_NOT_FOUND', 'Gift box line not found');
const conflict = (code: string, message: string) => apiError(HttpStatus.CONFLICT, code, message);

// Hidden things answer the same way as missing ones.
const REFUSALS: Record<LineProblem, () => Error> = {
  NOT_SOLD: giftNotFound,
  WRAP_NOT_SOLD: wrapNotFound,
  SOLD_OUT: () => conflict('SOLD_OUT', 'This gift is sold out'),
  NOT_ENOUGH_STOCK: () => conflict('NOT_ENOUGH_STOCK', 'There are not that many in stock'),
};

/**
 * Gift boxes. Nothing here holds stock: the checks only keep a box from asking for more
 * than the shop has now. Every change locks the box, so two at once cannot both pass.
 */
@Injectable()
export class CartService {
  constructor(private readonly em: EntityManager) {}

  /** A missing, unknown or expired token shows an empty box. */
  async view(token: string | undefined, lang: Lang): Promise<CartResponse> {
    const cart = await findCart(this.em, token);
    return toCart(cart ? await loadItems(this.em, cart) : [], lang);
  }

  /** `newToken` is set when this call made the box. A token sent by a client is never adopted. */
  addItem(
    token: string | undefined,
    wanted: AddItemBody,
    lang: Lang,
  ): Promise<{ cart: CartResponse; newToken: string | null }> {
    return this.em.transactional(async (tx) => {
      const existing = await findCart(tx, token, LockMode.PESSIMISTIC_WRITE);
      const newToken = existing ? null : newCartToken();
      const cart = existing ?? createCart(tx, newToken as string);
      const items = existing ? await loadItems(tx, existing) : [];

      const variant = await tx.findOne(
        ProductVariant,
        { sku: wanted.sku },
        { populate: ['product'] },
      );
      // Checked before the wrap, or a bad wrap would show that a hidden gift exists.
      if (!variant?.product.isActive) throw giftNotFound();
      const wrap = wanted.wrap ? await tx.findOne(GiftWrap, { slug: wanted.wrap }) : null;
      if (wanted.wrap && !wrap) throw wrapNotFound();
      const message = wanted.message ?? null;

      // The same gift, wrap and message make one line.
      const same = items.find(
        (item) =>
          item.variant.id === variant.id &&
          (item.wrap?.id ?? null) === (wrap?.id ?? null) &&
          (item.cardMessage ?? null) === message,
      );
      if (!same && items.length >= MAX_LINES) {
        throw conflict('CART_FULL', `A gift box has at most ${MAX_LINES} lines`);
      }
      const quantity = (same?.quantity ?? 0) + wanted.quantity;
      if (quantity > MAX_QUANTITY_PER_LINE) {
        throw conflict('QUANTITY_LIMIT', `A line has at most ${MAX_QUANTITY_PER_LINE} gifts`);
      }
      requireAvailable(variant, wrap, quantityOfVariant(items, variant.id) + wanted.quantity);

      if (same) same.quantity = quantity;
      else tx.create(CartItem, { cart, variant, wrap, cardMessage: message, quantity });
      await tx.flush();

      return { cart: toCart(await loadItems(tx, cart), lang), newToken };
    });
  }

  /** Lowering a quantity is always allowed, even when the gift can no longer be had. */
  updateItem(
    token: string | undefined,
    id: string,
    quantity: number,
    lang: Lang,
  ): Promise<CartResponse> {
    return this.em.transactional(async (tx) => {
      const { items, item } = await lockItem(tx, token, id);
      const added = quantity - item.quantity;
      if (added > 0) {
        const wanted = quantityOfVariant(items, item.variant.id) + added;
        requireAvailable(item.variant, item.wrap ?? null, wanted);
      }
      item.quantity = quantity;
      await tx.flush();
      return toCart(items, lang);
    });
  }

  removeItem(token: string | undefined, id: string, lang: Lang): Promise<CartResponse> {
    return this.em.transactional(async (tx) => {
      const { items, item } = await lockItem(tx, token, id);
      tx.remove(item);
      await tx.flush();
      return toCart(
        items.filter((other) => other !== item),
        lang,
      );
    });
  }
}

async function findCart(
  em: EntityManager,
  token: string | undefined,
  lockMode?: LockMode.PESSIMISTIC_WRITE,
): Promise<Cart | null> {
  if (!token || !isCartToken(token)) return null;
  return em.findOne(
    Cart,
    { tokenHash: hashCartToken(token), expiresAt: { $gt: new Date() } },
    { lockMode },
  );
}

function createCart(em: EntityManager, token: string): Cart {
  return em.create(Cart, {
    tokenHash: hashCartToken(token),
    expiresAt: new Date(Date.now() + CART_DAYS * DAY_MS),
  });
}

/** Everything a response needs, in one query per relation. */
function loadItems(em: EntityManager, cart: Cart): Promise<CartItem[]> {
  return em.find(
    CartItem,
    { cart },
    {
      populate: ['variant.product.images', 'variant.product.variants', 'wrap'],
      orderBy: { id: 'asc' },
      strategy: 'select-in',
    },
  );
}

/** A line of another box answers the same way as a missing one. */
async function lockItem(em: EntityManager, token: string | undefined, id: string) {
  const cart = await findCart(em, token, LockMode.PESSIMISTIC_WRITE);
  const items = cart ? await loadItems(em, cart) : [];
  const item = ITEM_ID.test(id) ? items.find((one) => one.id === Number(id)) : undefined;
  if (!item) throw itemNotFound();
  return { items, item };
}

function requireAvailable(variant: ProductVariant, wrap: GiftWrap | null, wanted: number): void {
  const problem = lineProblem({
    productIsActive: variant.product.isActive,
    wrapIsActive: wrap?.isActive ?? null,
    stock: variant.stock,
    wanted,
  });
  if (problem) throw REFUSALS[problem]();
}
