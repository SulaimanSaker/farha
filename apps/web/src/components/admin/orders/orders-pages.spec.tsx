import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { AdminOrder, AdminOrderList } from '../../../api/admin-orders';
import { getDictionary } from '../../../i18n/dictionaries';
import { OrderDetail } from './order-detail';
import { OrderList } from './order-list';

// The buttons call server actions, which the page tests do not run.
vi.mock('../../../admin/orders-actions', () => ({
  advanceOrder: async () => null,
  cancelOrder: async () => null,
}));

const order: AdminOrder = {
  number: 'FR-0123456789',
  placedAt: '2026-12-05T10:00:00.000Z',
  status: 'placed',
  payment: 'paid',
  needsPerson: false,
  totalFils: 180_00,
  masked: false,
  erased: false,
  customer: {
    senderName: 'Zainab Almansoori',
    senderEmail: 'zainab@example.com',
    recipientName: 'Khalid Alshamsi',
    emirate: 'sharjah',
    address: 'Villa 9, <b>Hidden</b> Street',
  },
  items: [
    {
      slug: 'mug',
      name: 'Mug',
      variantName: null,
      priceFils: 90_00,
      wrap: null,
      message: '<i>Happy birthday</i>',
      quantity: 2,
      totalFils: 180_00,
    },
  ],
  next: 'packed',
  canCancel: true,
};

const detail = (change: Partial<AdminOrder> = {}, canChange = true, locale: 'en' | 'ar' = 'en') =>
  renderToStaticMarkup(
    <OrderDetail locale={locale} order={{ ...order, ...change }} canChange={canChange} />,
  );

const hasButton = (html: string) => html.includes('<button type="submit"');

describe('one order', () => {
  it('shows an admin everything, with the next step and the cancel block', () => {
    const html = detail();

    expect(html).toContain('Zainab Almansoori');
    expect(html).toContain('Sharjah');
    expect(html).toContain('Mark as packed');
    expect(html).toContain('<details');
    expect(html).toContain('Cancel this order');
    // Asked first: the button that cancels is inside the block that opens.
    expect(html).toMatch(/<details[\s\S]*Yes, cancel this order[\s\S]*<\/details>/);
    expect(html).toContain('whole payment of');
    // The status the page showed goes with the button.
    expect(html).toMatch(/name="from" value="placed"/);
  });

  it('shows text as text, never as markup', () => {
    const html = detail();

    expect(html).toContain('&lt;b&gt;Hidden&lt;/b&gt;');
    expect(html).toContain('&lt;i&gt;Happy birthday&lt;/i&gt;');
    expect(html).not.toContain('<b>Hidden');
  });

  it('offers the demo no button, and says why', () => {
    const html = detail({ masked: true }, false);

    expect(hasButton(html)).toBe(false);
    expect(html).not.toContain('<details');
    expect(html).toContain('Changing orders is turned off in the demo.');
    expect(html).toContain('names and emails are cut short');
  });

  it('says what is hidden from the demo, and what was erased, in words', () => {
    const demo = detail(
      {
        masked: true,
        customer: { ...order.customer, address: null, senderName: 'Z•••' },
        items: order.items.map((item) => ({ ...item, message: null })),
      },
      false,
    );
    const erased = detail({
      erased: true,
      customer: {
        senderName: null,
        senderEmail: null,
        recipientName: null,
        emirate: null,
        address: null,
      },
    });

    expect(demo).toContain('Z•••');
    expect(demo).toContain('Hidden in the demo');
    expect(erased).toContain('Details erased');
    expect(erased).not.toContain('Hidden in the demo');
  });

  it('waits for payment before packing, and offers no step to an unpaid order', () => {
    const html = detail({ payment: 'unpaid', next: null });

    expect(html).toContain('This order can be packed once it is paid.');
    expect(html).not.toContain('Mark as packed');
    expect(html).toContain('If a payment page is open');
  });

  it('does not say it will be packed once paid when the payment does not match', () => {
    const html = detail({ payment: 'review', needsPerson: true, next: null });

    expect(html).not.toContain('can be packed once it is paid');
    expect(html).toContain('does not match the order');
  });

  it('offers nothing to change for a cancelled or delivered order', () => {
    for (const status of ['cancelled', 'delivered'] as const) {
      const html = detail({ status, next: null, canCancel: false });

      expect(hasButton(html)).toBe(false);
      expect(html).not.toContain('<details');
    }
  });

  it.each([
    ['refunding', 'The refund has not been sent yet'],
    ['review', 'does not match the order'],
  ] as const)('says why an order with a payment that is %s needs a person', (payment, note) => {
    const html = detail({ payment, needsPerson: true, status: 'cancelled', next: null });

    expect(html).toContain('Needs a person');
    expect(html).toContain(note);
  });

  it('warns of a refund of the whole payment only when money came in', () => {
    // Prices hold a no-break space.
    expect(detail({ payment: 'paid' }).replaceAll(' ', ' ')).toContain('AED 180 is refunded');
    expect(detail({ payment: 'review', needsPerson: true })).toContain(
      'the whole payment is refunded',
    );
    expect(detail({ payment: 'unpaid', next: null })).not.toContain('refunded');
  });

  it('is written right to left in Arabic, with every text from the Arabic dictionary', () => {
    const html = detail({}, true, 'ar');
    const text = getDictionary('ar');

    expect(html).toContain(text.advanceButtons.packed);
    expect(html).toContain(text.cancelOrderSummary);
    expect(html).toContain(text.customerTitle);
    expect(html).not.toContain('Mark as packed');
  });
});

const list: AdminOrderList = {
  items: [
    {
      number: 'FR-0123456789',
      placedAt: '2026-12-05T10:00:00.000Z',
      customer: 'Zainab',
      totalFils: 180_00,
      status: 'placed',
      payment: 'paid',
      needsPerson: false,
    },
    {
      number: 'FR-9876543210',
      placedAt: '2026-12-04T10:00:00.000Z',
      customer: null,
      totalFils: 99_00,
      status: 'cancelled',
      payment: 'refunding',
      needsPerson: true,
    },
  ],
  total: 45,
  page: 2,
  pageSize: 20,
  masked: false,
};

const listing = (
  change: Partial<AdminOrderList> = {},
  query: { status?: 'packed' | 'attention'; search: string; page: number } = {
    search: '',
    page: 2,
  },
  locale: 'en' | 'ar' = 'en',
) =>
  renderToStaticMarkup(<OrderList locale={locale} list={{ ...list, ...change }} query={query} />);

describe('the order list', () => {
  it('links each order, with its status and payment in words', () => {
    const html = listing();

    expect(html).toContain('href="/en/admin/orders/FR-0123456789"');
    expect(html).toContain('href="/en/admin/orders/FR-9876543210"');
    expect(html).toContain('Placed');
    expect(html).toContain('Cancelled');
    expect(html).toContain('Refund due');
    expect(html).toContain('45 orders');
  });

  it('marks the order that needs a person, with words', () => {
    const html = listing();

    expect(html.match(/Needs a person/g)).toHaveLength(2);
    // Once on the filter, once on the order.
    expect(html).toContain('bg-coral');
  });

  it('says an erased customer is erased', () => {
    expect(listing()).toContain('Details erased');
  });

  it('filters and searches with links and a form that read, so no JavaScript is needed', () => {
    const html = listing({}, { status: 'packed', search: 'FR-01', page: 2 });

    expect(html).toContain('href="/en/admin/orders?status=attention&amp;search=FR-01"');
    const form = html.match(/<form[^>]*role="search"[^>]*>/)?.[0] ?? '';
    expect(form).toContain('action="/en/admin/orders"');
    expect(form).toContain('method="get"');
    expect(html).toContain('<input type="hidden" name="status" value="packed"/>');
    expect(html).toContain('value="FR-01"');
    expect(html).toMatch(/aria-current="page"[^>]*>(<span[^>]*>)?Packed/);
  });

  it('pages 20 at a time, keeping the filter and the search', () => {
    const html = listing({}, { status: 'packed', search: 'AB', page: 2 });

    expect(html).toContain('Page 2 of 3');
    expect(html).toContain('href="/en/admin/orders?status=packed&amp;search=AB"');
    expect(html).toContain('href="/en/admin/orders?status=packed&amp;search=AB&amp;page=3"');
  });

  it('has no paging for one page', () => {
    expect(listing({ total: 2, page: 1 }, { search: '', page: 1 })).not.toContain('Page 1 of');
  });

  it('says there are no orders, or none that match', () => {
    expect(listing({ items: [], total: 0 }, { search: '', page: 1 })).toContain(
      'There are no orders yet.',
    );
    expect(listing({ items: [], total: 0 }, { search: 'ZZ', page: 1 })).toContain(
      'No orders match.',
    );
  });

  it.each(['en', 'ar'] as const)('says a page past the last one has no orders, in %s', (locale) => {
    const text = getDictionary(locale);

    // With and without a search: either way there are orders, just not on this page.
    for (const search of ['', 'FR-']) {
      const html = listing({ items: [], total: 45, page: 9 }, { search, page: 9 }, locale);

      expect(html).toContain(text.ordersPageEmpty);
      expect(html).not.toContain(text.ordersEmpty);
      expect(html).not.toContain(text.ordersNoMatch);
    }
  });

  it('is in Arabic, with Arabic words for filters and counts', () => {
    const html = listing({}, { search: '', page: 2 }, 'ar');
    const text = getDictionary('ar');

    expect(html).toContain(text.ordersFilterAttention);
    expect(html).toContain('href="/ar/admin/orders/FR-0123456789"');
    expect(html).toContain('45 طلب');
  });
});
