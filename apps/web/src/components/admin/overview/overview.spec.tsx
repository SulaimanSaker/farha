import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Stats } from '../../../api/admin-stats';
import { getDictionary } from '../../../i18n/dictionaries';
import { Overview } from './overview';

const DAYS = [
  '2026-11-30',
  '2026-12-01',
  '2026-12-02',
  '2026-12-03',
  '2026-12-04',
  '2026-12-05',
  '2026-12-06',
];

const stats: Stats = {
  days: DAYS.map((date, index) => ({
    date,
    orders: index === 2 ? 0 : index + 1,
    salesFils: index === 2 ? 0 : (index + 1) * 50_00,
  })),
  totals: { orders: 25, salesFils: 1_250_00, averageFils: 50_00 },
  topGifts: [
    { slug: 'mug', name: 'Hand <b>painted</b> mug', quantity: 9 },
    { slug: 'candle', name: 'Candle', quantity: 1 },
  ],
  runningLow: {
    total: 12,
    items: [
      { slug: 'plant', name: 'Plant kit', sku: 'PLANT-A', variantName: 'Small', stock: 0 },
      { slug: 'mug', name: 'Mug', sku: 'MUG-A', variantName: 'Blue', stock: 3 },
    ],
  },
  needsPerson: 2,
};

const page = (change: Partial<Stats> = {}, locale: 'en' | 'ar' = 'en') =>
  renderToStaticMarkup(<Overview locale={locale} stats={{ ...stats, ...change }} />);

// Prices hold a no-break space.
const plain = (html: string) => html.replaceAll(' ', ' ');

describe('the figures', () => {
  it('show the sales, the paid orders and the average, as AED', () => {
    const html = plain(page());

    expect(html).toContain('Sales');
    expect(html).toContain('AED 1,250');
    expect(html).toContain('Paid orders');
    expect(html).toMatch(/Paid orders<\/dt><dd[^>]*><bdi>25</);
    expect(html).toContain('Average order');
    expect(html).toMatch(/Average order<\/dt><dd[^>]*><bdi>AED 50</);
  });

  it('say there is no average when there are no orders', () => {
    const html = page({
      days: stats.days.map((day) => ({ ...day, orders: 0, salesFils: 0 })),
      totals: { orders: 0, salesFils: 0, averageFils: null },
    });

    expect(html).toMatch(/Average order<\/dt><dd[^>]*><bdi>None</);
  });
});

describe('the sales by day', () => {
  it('has a table of the 7 days with the orders and sales of each, and a total', () => {
    const html = plain(page());

    const rows = html.match(/<tbody>[\s\S]*?<\/tbody>/)?.[0].match(/<tr/g) ?? [];
    expect(rows).toHaveLength(7);
    expect(html).toContain('Sun, 6 Dec');
    expect(html).toContain('Mon, 30 Nov');
    expect(html).toMatch(/<tfoot>[\s\S]*Total[\s\S]*>25<[\s\S]*AED 1,250/);
    expect(html).toContain('<caption class="sr-only">Sales by day</caption>');
  });

  it('draws bars for the eyes only, as tall as the day is to the best day', () => {
    const html = page();

    const chart =
      html.match(/<div aria-hidden="true" class="flex h-44[\s\S]*?<\/div><\/div><\/div>/)?.[0] ??
      '';
    const heights = [...chart.matchAll(/height:(\d+)%/g)].map((match) => Number(match[1]));
    expect(heights).toHaveLength(7);
    // The best day is the last, the day with no sales has no bar, and the rest in between.
    expect(heights).toEqual([14, 29, 0, 57, 71, 86, 100]);
  });

  it('says there are no sales, and draws no bars, when there are none', () => {
    const html = page({
      days: stats.days.map((day) => ({ ...day, orders: 0, salesFils: 0 })),
    });

    expect(html).toContain('There are no sales in the last 7 days.');
    expect(html).not.toContain('height:');
    expect(html.match(/<tbody>[\s\S]*?<\/tbody>/)?.[0].match(/<tr/g)).toHaveLength(7);
  });
});

describe('the lists', () => {
  it('link each gift to its page in the dashboard, with the pieces sold', () => {
    const html = page();

    // The candle is only in this list, so the link is this list's.
    expect(html).toContain('href="/en/admin/products/candle"');
    expect(html).toContain('9 pieces sold');
    expect(html).toContain('1 piece sold');
  });

  it('show a name as text, never as markup', () => {
    const html = page();

    expect(html).toContain('Hand &lt;b&gt;painted&lt;/b&gt; mug');
    expect(html).not.toContain('<b>painted');
  });

  it('say what is running low, with sold out in words, and how many more there are', () => {
    const html = page();

    expect(html).toContain('Plant kit');
    expect(html).toContain('Sold out');
    expect(html).toContain('3 left');
    expect(html).toContain('10 more are not shown.');
    expect(html).toContain('href="/en/admin/products/plant"');
  });

  it('have words for nothing to show', () => {
    const html = page({ topGifts: [], runningLow: { total: 0, items: [] } });

    expect(html).toContain('Nothing was sold in the last 7 days.');
    expect(html).toContain('Nothing is running low.');
    expect(html).not.toContain('more are not shown');
  });
});

describe('orders that need a person', () => {
  it('are named, with a link to the orders list that is filtered to them', () => {
    const html = page();

    expect(html).toContain('2 orders need a person.');
    expect(html).toContain('href="/en/admin/orders?status=attention"');
  });

  it('are not mentioned when there are none', () => {
    expect(page({ needsPerson: 0 })).not.toContain('need a person');
  });
});

describe('in Arabic', () => {
  it('is written from the Arabic dictionary, with the same figures', () => {
    const html = plain(page({}, 'ar'));
    const text = getDictionary('ar');

    expect(html).toContain(text.figureSales);
    expect(html).toContain(text.salesByDayTitle);
    expect(html).toContain(text.topGiftsTitle);
    expect(html).toContain('href="/ar/admin/products/mug"');
    expect(html).toContain('href="/ar/admin/orders?status=attention"');
    expect(html).not.toContain('Best sellers');
    expect(html).toMatch(/1,250/);
  });
});
