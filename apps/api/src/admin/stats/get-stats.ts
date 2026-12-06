import type { EntityManager } from '@mikro-orm/postgresql';
import type { Lang } from '../../catalog/dto/lang.query.js';
import { ProductVariant } from '../../catalog/entities/index.js';
import { LOW_STOCK_AT_MOST, localName } from '../../catalog/to-response.js';
import { Payment } from '../../payments/entities/index.js';
import { ATTENTION_STATES } from '../orders/to-admin-order.js';
import type { RunningLowItem, StatsDay, StatsGift, StatsResponse } from './dto/responses.js';
import { giftsSold, salesByDay } from './sales-queries.js';
import { averageFils, statsWindow } from './stats-window.js';

const TOP_GIFTS = 5;
const RUNNING_LOW_SHOWN = 10;

const byName = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** A day with no sales is still a day, so that the chart has no gap. */
function fillDays(days: string[], sold: Awaited<ReturnType<typeof salesByDay>>): StatsDay[] {
  const bySale = new Map(sold.map((day) => [day.date, day]));
  return days.map((date) => ({
    date,
    orders: bySale.get(date)?.orders ?? 0,
    salesFils: bySale.get(date)?.salesFils ?? 0,
  }));
}

async function topGifts(
  em: EntityManager,
  window: ReturnType<typeof statsWindow>,
  lang: Lang,
): Promise<StatsGift[]> {
  const sold = await giftsSold(em, window);
  return (
    sold
      .map((gift) => ({
        slug: gift.slug,
        name: lang === 'ar' ? gift.nameAr : gift.nameEn,
        quantity: gift.quantity,
      }))
      // Most pieces first. A tie goes to the lower name, then the lower address, so that the
      // order never changes between two requests.
      .sort((a, b) => b.quantity - a.quantity || byName(a.name, b.name) || byName(a.slug, b.slug))
      .slice(0, TOP_GIFTS)
  );
}

/** Variants of shown products that are almost gone, fewest first. */
async function runningLow(em: EntityManager, lang: Lang): Promise<StatsResponse['runningLow']> {
  const [variants, total] = await em.findAndCount(
    ProductVariant,
    { stock: { $lte: LOW_STOCK_AT_MOST }, product: { isActive: true } },
    {
      populate: ['product'],
      orderBy: { stock: 'asc', id: 'asc' },
      limit: RUNNING_LOW_SHOWN,
    },
  );
  const items: RunningLowItem[] = variants.map((variant) => ({
    slug: variant.product.slug,
    name: localName(lang, variant.product),
    sku: variant.sku,
    variantName: localName(lang, variant),
    stock: variant.stock,
  }));
  return { total, items };
}

/** The overview: the last 7 days of sales, the best gifts, and what is running out. */
export async function getStats(em: EntityManager, now: Date, lang: Lang): Promise<StatsResponse> {
  const window = statsWindow(now);
  const days = fillDays(window.days, await salesByDay(em, window));
  const orders = days.reduce((sum, day) => sum + day.orders, 0);
  const salesFils = days.reduce((sum, day) => sum + day.salesFils, 0);

  return {
    days,
    totals: { orders, salesFils, averageFils: averageFils(salesFils, orders) },
    topGifts: await topGifts(em, window, lang),
    runningLow: await runningLow(em, lang),
    // One payment for each order, so counting payments counts orders.
    needsPerson: await em.count(Payment, { state: { $in: ATTENTION_STATES } }),
  };
}
