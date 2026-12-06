import type { EntityManager } from '@mikro-orm/postgresql';
import { GiftWrap, Product } from '../../catalog/entities/index.js';
import { Order, OrderItem } from '../../orders/entities/index.js';
import { EMIRATES, HOLD_MINUTES, type OrderStatus } from '../../orders/order-limits.js';
import { statsWindow } from '../../admin/stats/stats-window.js';

/**
 * Invented orders for the demo, so that the dashboard has something to show. Everything in
 * them is made up: no real person, address or email.
 *
 * They are safe to leave in a real database: they have no payment, so cancelling one never
 * asks Stripe and the refund task has nothing to retry; no link to a variant, so cancelling
 * one never gives back stock that was never taken; and none is unpaid and placed, so the
 * task that releases holds leaves them alone. They are found again by their number.
 */
export const SAMPLE_ORDER_PREFIX = 'FR-S4MP1E';

const ORDER_COUNT = 40;
const DAYS = 14;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

type Language = 'en' | 'ar';

const SENDERS: Record<Language, readonly (readonly [string, string])[]> = {
  en: [
    ['Noor', 'Almazrouei'],
    ['Faris', 'Alketbi'],
    ['Mariam', 'Alhosani'],
    ['Omar', 'Alnuaimi'],
    ['Huda', 'Albalushi'],
    ['Saif', 'Alshehhi'],
  ],
  ar: [
    ['نور', 'المزروعي'],
    ['فارس', 'الكتبي'],
    ['مريم', 'الحوسني'],
    ['عمر', 'النعيمي'],
    ['هدى', 'البلوشي'],
    ['سيف', 'الشحي'],
  ],
};

const RECIPIENTS: Record<Language, readonly string[]> = {
  en: ['Aisha Sample', 'Khalid Sample', 'Rashed Sample', 'Salma Sample', 'Yousef Sample'],
  ar: ['عائشة نموذج', 'خالد نموذج', 'راشد نموذج', 'سلمى نموذج', 'يوسف نموذج'],
};

const MESSAGES: Record<Language, readonly string[]> = {
  en: [
    'Happy birthday! Enjoy your day.',
    'Thank you for everything.',
    'Congratulations!',
    'Eid Mubarak!',
  ],
  ar: ['عيد ميلاد سعيد! أتمنى لك يوماً جميلاً.', 'شكراً على كل شيء.', 'مبروك!', 'عيد مبارك!'],
};

/** The same numbers every run, so that two runs give the same shape. */
function sequence(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let value = Math.imul(state ^ (state >>> 15), 1 | state);
    value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

const pick = <Item>(items: readonly Item[], roll: number): Item =>
  items[Math.floor(roll * items.length)] as Item;

/** How an order of this age stands: the older, the further along. */
function outcome(age: number, roll: number): { status: OrderStatus; refunded: boolean } {
  if (roll < 0.08) return { status: 'cancelled', refunded: true };
  if (roll < 0.12) return { status: 'cancelled', refunded: false };
  if (age >= 5) return { status: 'delivered', refunded: false };
  if (age >= 3) return { status: roll < 0.6 ? 'delivered' : 'shipped', refunded: false };
  if (age >= 1) return { status: roll < 0.5 ? 'shipped' : 'packed', refunded: false };
  return { status: roll < 0.5 ? 'packed' : 'placed', refunded: false };
}

interface Catalog {
  products: Product[];
  wraps: GiftWrap[];
}

function addLines(
  em: EntityManager,
  order: Order,
  language: Language,
  next: () => number,
  { products, wraps }: Catalog,
): number {
  let total = 0;
  const lines = 1 + Math.floor(next() * 3);
  for (let line = 0; line < lines; line += 1) {
    const product = pick(products, next());
    const variants = product.variants.getItems();
    const variant = pick(variants, next());
    const wrap = wraps.length > 0 && next() < 0.25 ? pick(wraps, next()) : null;
    const quantity = 1 + Math.floor(next() * 3);
    em.create(OrderItem, {
      order,
      // No variant: cancelling a sample order must not give back stock that was not taken.
      variant: null,
      productSlug: product.slug,
      sku: variant.sku,
      nameEn: product.nameEn,
      nameAr: product.nameAr,
      variantNameEn: variants.length > 1 ? variant.nameEn : null,
      variantNameAr: variants.length > 1 ? variant.nameAr : null,
      priceFils: product.priceFils,
      wrapNameEn: wrap?.nameEn ?? null,
      wrapNameAr: wrap?.nameAr ?? null,
      wrapPriceFils: wrap?.priceFils ?? 0,
      cardMessage: next() < 0.5 ? pick(MESSAGES[language], next()) : null,
      quantity,
      createdAt: order.createdAt,
    });
    total += quantity * (product.priceFils + (wrap?.priceFils ?? 0));
  }
  return total;
}

function addOrder(
  em: EntityManager,
  index: number,
  now: Date,
  today: number,
  next: () => number,
  catalog: Catalog,
): void {
  // One order on each of the days, then more on the recent ones.
  const age = index < DAYS ? index : Math.floor(next() ** 2 * DAYS);
  const language: Language = next() < 0.5 ? 'en' : 'ar';
  const [first, family] = pick(SENDERS[language], next());
  const placed = Math.min(
    today - age * DAY_MS + (8 + next() * 14) * HOUR_MS,
    now.getTime() - (index + 1) * 60_000,
  );
  const { status, refunded } = outcome(age, next());
  const cancelled = status === 'cancelled';

  const order = em.create(Order, {
    number: `${SAMPLE_ORDER_PREFIX}${String(index + 1).padStart(4, '0')}`,
    language,
    senderName: `${first} ${family}`,
    senderEmail: `sample.sender.${index + 1}@example.invalid`,
    recipientName: pick(RECIPIENTS[language], next()),
    emirate: pick(EMIRATES, next()),
    address: `Sample Villa ${1 + Math.floor(next() * 90)}, Sample Street ${1 + Math.floor(next() * 40)}`,
    totalFils: 0,
    status,
    paymentStatus: refunded ? 'refunded' : cancelled ? 'unpaid' : 'paid',
    holdExpiresAt: new Date(placed + HOLD_MINUTES * 60_000),
    // A cancelled order has had its stock given back, so nothing ever gives it back again.
    stockReleasedAt: cancelled ? new Date(placed + (HOLD_MINUTES + 5) * 60_000) : null,
    createdAt: new Date(placed),
  });
  order.totalFils = addLines(em, order, language, next, catalog);
}

/** Deletes the sample orders, and only those. Their lines go with them. */
export function removeSampleOrders(em: EntityManager): Promise<number> {
  // The email too, so that a real order whose random number starts the same way is safe.
  return em.nativeDelete(Order, {
    number: { $like: `${SAMPLE_ORDER_PREFIX}%` },
    senderEmail: { $like: '%@example.invalid' },
  });
}

/**
 * Writes about 40 orders over the last 14 days, from the products and wraps that are in the
 * catalog, in place of the sample orders that were written before.
 */
export async function seedSampleOrders(em: EntityManager, now = new Date()): Promise<number> {
  return em.transactional(async (tx) => {
    const products = await tx.find(
      Product,
      { isActive: true, variants: { $some: {} } },
      { populate: ['variants'], orderBy: { id: 'asc' } },
    );
    if (products.length === 0) {
      throw new Error('There is no catalog to take products from. Run db:seed first.');
    }
    const wraps = await tx.find(GiftWrap, { isActive: true }, { orderBy: { id: 'asc' } });

    await removeSampleOrders(tx);
    const today = statsWindow(now).to.getTime() - DAY_MS;
    const next = sequence(20261206);
    for (let index = 0; index < ORDER_COUNT; index += 1) {
      addOrder(tx, index, now, today, next, { products, wraps });
    }
    return ORDER_COUNT;
  });
}
