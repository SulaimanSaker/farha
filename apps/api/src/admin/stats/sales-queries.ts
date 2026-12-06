import type { EntityManager } from '@mikro-orm/postgresql';
import { SHOP_TIME_ZONE, type StatsWindow } from './stats-window.js';

/**
 * The one definition of a sale, used by every figure: the order is paid and not cancelled.
 * An unpaid order, a cancelled one (also while its refund is still due) and a refunded one
 * are not sales. An order counts when it was placed, since the order keeps no time of payment.
 */
const SALE = `o.payment_status = 'paid' and o.status <> 'cancelled' and o.created_at >= ? and o.created_at < ?`;

export interface SalesOfDay {
  date: string;
  orders: number;
  salesFils: number;
}

export interface SoldGift {
  slug: string;
  quantity: number;
  nameEn: string;
  nameAr: string;
}

interface DayRow {
  day: string;
  orders: number;
  sales: string;
}

interface GiftRow {
  slug: string;
  quantity: number;
  name_en: string;
  name_ar: string;
}

/** The days that have sales. The zone is written in the query, so the server's zone is not used. */
export async function salesByDay(em: EntityManager, window: StatsWindow): Promise<SalesOfDay[]> {
  const rows = await em.getConnection().execute<DayRow[]>(
    `select to_char(o.created_at at time zone '${SHOP_TIME_ZONE}', 'YYYY-MM-DD') as day,
            count(*)::int as orders,
            coalesce(sum(o.total_fils), 0)::text as sales
       from "order" o
      where ${SALE}
      group by 1`,
    [window.from, window.to],
  );
  return rows.map((row) => ({
    date: row.day,
    orders: row.orders,
    salesFils: Number(row.sales),
  }));
}

/** Every product sold in the window with its pieces, named as its latest line was. */
export async function giftsSold(em: EntityManager, window: StatsWindow): Promise<SoldGift[]> {
  const rows = await em.getConnection().execute<GiftRow[]>(
    `select i.product_slug as slug,
            sum(i.quantity)::int as quantity,
            (array_agg(i.name_en order by i.created_at desc, i.id desc))[1] as name_en,
            (array_agg(i.name_ar order by i.created_at desc, i.id desc))[1] as name_ar
       from order_item i
       join "order" o on o.id = i.order_id
      where ${SALE}
      group by i.product_slug`,
    [window.from, window.to],
  );
  return rows.map((row) => ({
    slug: row.slug,
    quantity: row.quantity,
    nameEn: row.name_en,
    nameAr: row.name_ar,
  }));
}
