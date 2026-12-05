// The states of a tracked order, most of which the browser tests cannot reach.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { TrackedOrder } from '../../api/orders';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { TrackedOrderDetails } from './tracked-order';

const order: TrackedOrder = {
  number: 'FR-0123456789',
  status: 'placed',
  payment: 'unpaid',
  payable: true,
  totalFils: 180_00,
  items: [
    {
      name: 'Mug',
      variantName: 'Blue',
      wrap: { name: 'Ribbon box', priceFils: 25_00 },
      quantity: 2,
      totalFils: 180_00,
    },
  ],
};

const show = (change: Partial<TrackedOrder> = {}, locale: Locale = 'en') =>
  renderToStaticMarkup(<TrackedOrderDetails locale={locale} order={{ ...order, ...change }} />);

describe('a tracked order', () => {
  it('shows its number, gifts and total, and no way to pay', () => {
    const html = show();

    expect(html).toContain('FR-0123456789');
    expect(html).toContain('Mug');
    expect(html).toContain('Option: Blue');
    expect(html).toContain('Wrap: Ribbon box (AED');
    expect(html).toMatch(/AED\s180/);
    expect(html).toContain(getDictionary('en').trackPayHere);
    expect(html).not.toMatch(/<(button|form|input|a)\b/);
  });

  it.each(['en', 'ar'] as const)('names every status and payment in /%s', (locale) => {
    const text = getDictionary(locale);
    for (const status of ['placed', 'packed', 'shipped', 'delivered', 'cancelled'] as const) {
      expect(show({ status }, locale)).toContain(text.orderStatuses[status]);
    }
    for (const payment of ['unpaid', 'paid', 'refunding', 'refunded', 'review'] as const) {
      expect(show({ payment }, locale)).toContain(text.paymentStates[payment]);
    }
  });

  it('says nothing about where to pay when it cannot be paid', () => {
    // Unpaid and placed all the same: payments off, or the hold just ended.
    expect(show({ payable: false })).not.toContain(getDictionary('en').trackPayHere);
  });
});
