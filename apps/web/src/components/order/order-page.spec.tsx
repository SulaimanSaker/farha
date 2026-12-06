// What the order page asks the API: a visit only reads, and a shopper back from Stripe has
// the payment checked first.
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { OrderView } from '../../api/orders';
import OrderPage from '../../app/[lang]/(shop)/orders/[number]/page';
import { getDictionary } from '../../i18n/dictionaries';

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => ({ value: 'a'.repeat(43) }) }),
  headers: async () => new Headers(),
}));
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('not found');
  },
  unstable_rethrow: () => undefined,
}));

const NUMBER = 'FR-0123456789';
const order: OrderView = {
  number: NUMBER,
  status: 'placed',
  paymentStatus: 'unpaid',
  payment: 'ready',
  placedAt: '2026-12-05T10:00:00.000Z',
  holdExpiresAt: '2999-01-01T00:00:00.000Z',
  totalFils: 25_00,
  items: [],
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** An API that answers each request with `answer`, and the requests it was sent. */
function api(answer: (path: string) => Response = () => Response.json(order)) {
  const sent: string[] = [];
  vi.stubGlobal('fetch', async (url: URL, init: RequestInit = {}) => {
    sent.push(`${init.method ?? 'GET'} ${url.pathname}`);
    return answer(url.pathname);
  });
  return sent;
}

const open = async (payment?: string | string[]) =>
  renderToStaticMarkup(
    await OrderPage({
      params: Promise.resolve({ lang: 'en', number: NUMBER }),
      searchParams: Promise.resolve(payment === undefined ? {} : { payment }),
    }),
  );

const text = getDictionary('en');

describe('the order page', () => {
  it.each([undefined, 'paid', '', ['return', 'return']])(
    'only reads the order when the address says %j',
    async (payment) => {
      const sent = api();

      const html = await open(payment);

      expect(sent).toEqual([`GET /orders/${NUMBER}`]);
      expect(html).not.toContain(text.notPaidYet);
      expect(html).not.toContain(text.paymentNotSeen);
    },
  );

  it.each([
    ['return', text.paymentNotSeen],
    ['cancelled', text.notPaidYet],
  ])('has the payment checked for a shopper back by "%s"', async (payment, note) => {
    const sent = api();

    const html = await open(payment);

    expect(sent).toEqual([`POST /orders/${NUMBER}/payment-check`]);
    expect(html).toContain(note);
  });

  it('shows the order and says so when the payment cannot be checked', async () => {
    const sent = api((path) =>
      path.endsWith('payment-check')
        ? Response.json({ code: 'PAYMENT_UNAVAILABLE' }, { status: 503 })
        : Response.json(order),
    );

    const html = await open('return');

    expect(sent).toEqual([`POST /orders/${NUMBER}/payment-check`, `GET /orders/${NUMBER}`]);
    expect(html).toContain(text.paymentUnchecked);
    // Not as if it had been checked.
    expect(html).not.toContain(text.paymentNotSeen);
  });

  it('keeps how the shopper came back in the address to try again', async () => {
    api(() => new Response('', { status: 500 }));

    const html = await open('return');

    expect(html).toContain(`href="/en/orders/${NUMBER}?payment=return"`);
  });
});
