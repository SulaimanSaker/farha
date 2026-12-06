// Reading the overview for the dashboard, from the server only.
import type { Locale } from '../i18n/config';
import { type Read, readAsStaff } from './admin-read';

// These copy the API's response shapes (apps/api/src/admin/stats/dto/responses.ts).
export interface StatsDay {
  /** `YYYY-MM-DD`, in the shop's time. */
  date: string;
  orders: number;
  salesFils: number;
}

export interface StatsGift {
  slug: string;
  name: string;
  quantity: number;
}

export interface RunningLowItem {
  slug: string;
  name: string;
  sku: string;
  variantName: string;
  stock: number;
}

export interface Stats {
  days: StatsDay[];
  totals: { orders: number; salesFils: number; averageFils: number | null };
  topGifts: StatsGift[];
  runningLow: { total: number; items: RunningLowItem[] };
  needsPerson: number;
}

export function getAdminStats(token: string, locale: Locale): Promise<Read<Stats>> {
  return readAsStaff(`/admin/stats?lang=${locale}`, token);
}
