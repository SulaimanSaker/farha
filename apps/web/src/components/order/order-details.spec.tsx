// States the browser tests cannot reach: they cannot wait for a hold to end.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { getOrder, type Order } from '../../api/orders';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { OrderDetails } from './order-details';

const order: Order = {
  number: 'FR-0123456789',
  status: 'placed',
  paymentStatus: 'unpaid',
  placedAt: '2026-12-05T10:00:00.000Z',
  holdExpiresAt: '2026-12-05T10:35:00.000Z',
  totalFils: 180_00,
  items: [
    {
      slug: 'mug',
      name: 'Mug',
      variantName: null,
      priceFils: 65_00,
      wrap: { name: 'Ribbon box', priceFils: 25_00 },
      message: '<b>For you</b>',
      quantity: 2,
      totalFils: 180_00,
    },
  ],
};

const before = Date.parse('2026-12-05T10:20:00.000Z');
const after = Date.parse('2026-12-05T10:36:00.000Z');

const show = (change: Partial<Order> = {}, now = before, locale: Locale = 'en') =>
  renderToStaticMarkup(<OrderDetails locale={locale} order={{ ...order, ...change }} now={now} />);

describe('an order', () => {
  it('says until when it is held, in UAE time, and that it cannot be paid', () => {
    const html = show();

    // 10:35 UTC is 14:35 in the UAE.
    expect(html).toMatch(/held until 2:35\s(PM|pm), UAE time/);
    expect(html).toContain(getDictionary('en').paymentSoon);
  });

  it.each(['en', 'ar'] as const)('says in /%s that its hold has ended', (locale) => {
    const html = show({}, after, locale);

    expect(html).toContain(getDictionary(locale).holdEnded);
    expect(html).not.toContain(getDictionary(locale).paymentSoon);
  });

  it('says it was cancelled, even if the time is not up', () => {
    const html = show({ status: 'cancelled' });

    expect(html).toContain('This order was cancelled.');
    expect(html).not.toContain('held until');
  });

  it('says why it was cancelled, once its hold has ended', () => {
    const html = show({ status: 'cancelled' }, after);

    expect(html).toContain('The hold on these gifts has ended. This order was cancelled.');
  });

  it('shows its lines, with a message as text', () => {
    const html = show();

    expect(html).toContain('&lt;b&gt;For you&lt;/b&gt;');
    expect(html).toMatch(/AED\s180/);
    expect(html).toContain('Wrap: Ribbon box (AED');
    expect(html).not.toContain('Option:');
  });
});

describe('asking for an order', () => {
  it.each(['../cart', 'FR-123', 'fr-0123456789', 'FR-0123456789?lang=fr', ''])(
    'never sends the address %j to the API',
    async (number) => {
      const fetch = vi.fn();
      vi.stubGlobal('fetch', fetch);

      expect(await getOrder(number, 'a'.repeat(43), 'en')).toBeNull();
      expect(fetch).not.toHaveBeenCalled();
      vi.unstubAllGlobals();
    },
  );
});
