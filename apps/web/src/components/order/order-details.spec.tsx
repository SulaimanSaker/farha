// States the browser tests cannot reach: they cannot wait for a hold to end, or have
// Stripe fail.
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkPayment, getOrder, type OrderView } from '../../api/orders';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { formatTime } from '../../i18n/format';
import { OrderDetails } from './order-details';
import type { Returned } from './payment';

const order: OrderView = {
  number: 'FR-0123456789',
  status: 'placed',
  paymentStatus: 'unpaid',
  payment: 'ready',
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

const show = (
  change: Partial<OrderView> = {},
  now = before,
  locale: Locale = 'en',
  back: { returned?: Returned; unchecked?: boolean } = {},
) =>
  renderToStaticMarkup(
    <OrderDetails locale={locale} order={{ ...order, ...change }} now={now} {...back} />,
  );

/** The page's text, as written in the dictionary. */
const says = (html: string) => html.replaceAll('&#x27;', "'");
const hasButton = (html: string) => html.includes('<button type="submit"');

describe('an order', () => {
  it('says until when it is held, in UAE time, and how to pay', () => {
    const html = show();

    // 10:35 UTC is 14:35 in the UAE.
    expect(html).toMatch(/held until 2:35\s(PM|pm), UAE time/);
    expect(html).toContain('4242 4242 4242 4242');
    expect(html).toContain('no real money moves');
    expect(html).toMatch(/<button type="submit"[^>]*>Pay now</);
    // The language and the number, and no amount for the browser to change.
    const inputs = html.match(/<input[^>]*>/g) ?? [];
    expect(inputs.map((input) => /name="([^"]*)"/.exec(input)?.[1])).toEqual(['lang', 'number']);
    expect(html).not.toContain('You have not paid yet.');
  });

  it.each(['en', 'ar'] as const)('says in /%s that payments are off', (locale) => {
    const html = show({ payment: 'unavailable' }, before, locale);

    expect(says(html)).toContain(getDictionary(locale).paymentOff);
    expect(hasButton(html)).toBe(false);
    expect(html).not.toContain('4242');
  });

  it.each(['en', 'ar'] as const)('says in /%s that its hold has ended', (locale) => {
    const html = show({ payment: 'none' }, after, locale);

    expect(html).toContain(getDictionary(locale).holdEnded);
    expect(hasButton(html)).toBe(false);
  });

  it.each([
    ['paid', { paymentStatus: 'paid', payment: 'none' }, 'paid'],
    ['refunded', { status: 'cancelled', paymentStatus: 'refunded', payment: 'none' }, 'refunded'],
    ['to be refunded', { status: 'cancelled', payment: 'refunding' }, 'refunding'],
    ['paid wrongly', { payment: 'review' }, 'paymentReview'],
  ] as const)('says that it is %s, and asks for no payment', (_case, change, key) => {
    for (const locale of ['en', 'ar'] as const) {
      // Even if its hold has time left, and even straight from Stripe, asked or not.
      const html = show(change, before, locale, { returned: 'return', unchecked: true });

      expect(says(html)).not.toContain(getDictionary(locale).paymentUnchecked);
      // Announced when it changes under a reader, as after a press on a stale page.
      expect(html).toMatch(/<p role="status"[^>]*>/);

      expect(html).toContain(getDictionary(locale)[key]);
      expect(hasButton(html)).toBe(false);
      expect(html).not.toContain(getDictionary(locale).paymentNotSeen);
      expect(html).not.toContain(formatTime(order.holdExpiresAt, locale));
    }
  });

  it.each([
    ['cancelled', {}, 'notPaidYet'],
    ['return', {}, 'paymentNotSeen'],
    ['return', { unchecked: true }, 'paymentUnchecked'],
  ] as const)('back from Stripe by "%s", still unpaid', (returned, back, key) => {
    const html = show({}, before, 'en', { returned, ...back });

    expect(says(html)).toContain(getDictionary('en')[key]);
    // Paying again opens the same page, so the button is safe to leave.
    expect(hasButton(html)).toBe(true);
  });

  it('does not claim to know the payment when Stripe could not be asked', () => {
    const html = show({ payment: 'none' }, after, 'en', { returned: 'return', unchecked: true });

    expect(says(html)).toContain(getDictionary('en').paymentUnchecked);
  });

  it('says it was cancelled, even if the time is not up', () => {
    const html = show({ status: 'cancelled', payment: 'none' });

    expect(html).toContain('This order was cancelled.');
    expect(html).not.toContain('held until');
  });

  it('says why it was cancelled, once its hold has ended', () => {
    const html = show({ status: 'cancelled', payment: 'none' }, after);

    expect(html).toContain('The hold on these gifts has ended. This order was cancelled.');
  });

  it.each(['en', 'ar'] as const)(
    'says that a cancelled paid order will be refunded, not that the payment arrived, in /%s',
    (locale) => {
      const text = getDictionary(locale);
      // As after an admin cancels a paid order, before and after the refund goes through.
      const refunding = show(
        { status: 'cancelled', paymentStatus: 'paid', payment: 'refunding' },
        before,
        locale,
      );
      const refunded = show(
        { status: 'cancelled', paymentStatus: 'refunded', payment: 'none' },
        before,
        locale,
      );

      expect(refunding).toContain(text.refunding);
      expect(refunding).not.toContain(text.paid);
      expect(refunded).toContain(text.refunded);
      expect(refunded).not.toContain(text.paid);
      expect(hasButton(refunding) || hasButton(refunded)).toBe(false);
    },
  );

  it('does not say that a payment came too late: a cancelled order may have been paid on time', () => {
    for (const locale of ['en', 'ar'] as const) {
      const text = getDictionary(locale);
      const all = [text.refunding, text.refunded, text.paymentStates.refunding].join(' ');

      expect(all).not.toMatch(/late|arrived after|متأخر|بعد إلغاء/);
    }
  });

  it.each(['packed', 'shipped', 'delivered'] as const)(
    'says when it is %s, next to the payment, in both languages',
    (status) => {
      for (const locale of ['en', 'ar'] as const) {
        const html = show({ status, paymentStatus: 'paid', payment: 'none' }, before, locale);
        const text = getDictionary(locale);

        expect(html).toContain(text.orderProgress[status]);
        expect(html).toContain(text.paid);
      }
    },
  );

  it('says nothing of progress before it is packed, or once it is cancelled', () => {
    for (const status of ['placed', 'cancelled'] as const) {
      const html = show({ status }, before, 'en');

      expect(html).not.toContain('has been packed');
      expect(html).not.toContain('has been shipped');
      expect(html).not.toContain('has been delivered');
    }
  });

  it.each(['en', 'ar'] as const)('says in /%s who else can see it, and for how long', (locale) => {
    const html = show({}, before, locale);

    expect(says(html)).toContain(getDictionary(locale).orderKeep.replace('{days}', '30'));
    expect(html).not.toContain('{days}');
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

describe('asking how a payment went', () => {
  const token = 'a'.repeat(43);
  const answers = (answer: () => Promise<Response>) => {
    const fetch = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(answer);
    vi.stubGlobal('fetch', fetch);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    return fetch;
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('asks with the box and the visitor, and waits longer than usual', async () => {
    const timeout = vi.spyOn(AbortSignal, 'timeout');
    const fetch = answers(async () => Response.json(order));

    expect(await checkPayment(order.number, token, 'ar', '203.0.113.7')).toEqual(order);

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(`${url?.pathname}${url?.search}`).toBe('/orders/FR-0123456789/payment-check?lang=ar');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({ 'x-cart-token': token, 'x-forwarded-for': '203.0.113.7' });
    expect(init?.body).toBeUndefined();
    expect(timeout).toHaveBeenCalledWith(20_000);
  });

  it.each([
    [
      'says to try later',
      async () => Response.json({ code: 'PAYMENT_UNAVAILABLE' }, { status: 503 }),
    ],
    ['has had too many', async () => Response.json({ code: 'TOO_MANY_REQUESTS' }, { status: 429 })],
    ['cannot be reached', async () => Promise.reject(new Error('down'))],
  ])('gives nothing when the API %s', async (_case, answer) => {
    answers(answer);

    expect(await checkPayment(order.number, token, 'en', null)).toBeNull();
  });

  it('never sends another address to the API', async () => {
    const fetch = answers(async () => Response.json(order));

    expect(await checkPayment('../cart', token, 'en', null)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
