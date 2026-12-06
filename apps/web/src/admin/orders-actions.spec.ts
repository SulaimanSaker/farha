import { inspect } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { advanceOrder, cancelOrder } from './orders-actions';

const request = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  headers: new Headers(),
  revalidate: vi.fn(),
  // Next.js leaves an action by throwing.
  redirect: vi.fn((address: string): never => {
    throw new Error(`redirect:${address}`);
  }),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      const value = request.cookies.get(name);
      return value === undefined ? undefined : { name, value };
    },
  }),
  headers: async () => request.headers,
}));
vi.mock('next/navigation', () => ({ redirect: request.redirect }));
vi.mock('next/cache', () => ({ revalidatePath: request.revalidate }));

const TOKEN = 'c'.repeat(43);
const NUMBER = 'FR-0123456789';

let logged: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  request.cookies.set('farha_staff', TOKEN);
  logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  request.cookies.clear();
  request.headers = new Headers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

function apiAnswers(answer: () => Promise<Response>) {
  const fetch = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

const answers = (status: number, body: unknown) =>
  apiAnswers(async () => Response.json(body, { status }));

function form(fields: Record<string, string> = {}, lang = 'en') {
  const data = new FormData();
  for (const [name, value] of Object.entries({ number: NUMBER, from: 'placed', lang, ...fields })) {
    data.set(name, value);
  }
  return data;
}

describe('moving an order on', () => {
  it('sends the status the page showed, with the session, and says the new one', async () => {
    const fetch = answers(200, { status: 'packed', payment: 'paid' });

    const state = await advanceOrder(null, form({}, 'ar'));

    expect(state).toEqual({ kind: 'moved', status: 'packed' });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url?.href).toBe(`http://127.0.0.1:3001/admin/orders/${NUMBER}/advance?lang=ar`);
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({ 'x-staff-token': TOKEN });
    expect(JSON.parse(String(init?.body))).toEqual({ from: 'placed' });
  });

  it('shows the page again as the order is, whatever the answer', async () => {
    answers(409, { code: 'ORDER_CHANGED' });

    await advanceOrder(null, form());

    expect(request.revalidate).toHaveBeenCalledWith(`/en/admin/orders/${NUMBER}`);
    expect(request.revalidate).toHaveBeenCalledWith('/en/admin/orders');
  });

  it.each([
    [409, 'ORDER_CHANGED'],
    [409, 'ORDER_NOT_PAID'],
    [409, 'ORDER_CANNOT_ADVANCE'],
    [403, 'READ_ONLY'],
    [404, 'ORDER_NOT_FOUND'],
  ])('says why after a %i %s', async (status, code) => {
    answers(status, { code });

    expect(await advanceOrder(null, form())).toEqual({ kind: 'error', error: code });
  });

  it.each([
    [503, { code: 'PAYMENT_UNAVAILABLE' }],
    [500, { code: 'INTERNAL_ERROR' }],
    [400, { code: 'VALIDATION_FAILED' }],
    [502, {}],
  ])('says it could not save after a %i', async (status, body) => {
    answers(status, body);

    expect(await advanceOrder(null, form())).toEqual({ kind: 'error', error: 'UNAVAILABLE' });
  });

  it('leaves for the login page when the session has ended', async () => {
    answers(401, { code: 'NOT_LOGGED_IN' });

    await expect(advanceOrder(null, form())).rejects.toThrow('redirect:/en/admin/login');
  });

  it('leaves for the login page without asking when there is no session', async () => {
    request.cookies.clear();
    const fetch = answers(200, {});

    await expect(advanceOrder(null, form({}, 'ar'))).rejects.toThrow('redirect:/ar/admin/login');

    expect(fetch).not.toHaveBeenCalled();
  });

  it('never puts anything but an order number into the address', async () => {
    const fetch = answers(200, {});

    for (const number of ['../auth/logout', 'FR-0123456789/cancel', '', 'fr-0123456789']) {
      expect(await advanceOrder(null, form({ number }))).toEqual({
        kind: 'error',
        error: 'ORDER_NOT_FOUND',
      });
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it('logs neither the session nor what the API sent', async () => {
    apiAnswers(async () => Response.json({ message: 'Zainab, Villa 9' }, { status: 500 }));

    await advanceOrder(null, form());

    const seen = inspect(logged.mock.calls, { depth: 8 });
    expect(seen).not.toContain(TOKEN);
    expect(seen).not.toContain('Zainab');
  });
});

describe('cancelling an order', () => {
  it('sends nothing but the order, and waits longer than usual', async () => {
    const fetch = answers(200, { status: 'cancelled', payment: 'unpaid' });
    const timeout = vi.spyOn(AbortSignal, 'timeout');

    expect(await cancelOrder(null, form({ refund: 'no', amount: '1' }))).toEqual({
      kind: 'cancelled',
      money: 'none',
    });

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url?.pathname).toBe(`/admin/orders/${NUMBER}/cancel`);
    expect(init?.body).toBeUndefined();
    expect(timeout).toHaveBeenCalledWith(20_000);
  });

  it.each([
    ['refunded', 'refunded'],
    ['refunding', 'refunding'],
    ['unpaid', 'none'],
  ] as const)('says what became of the money when it is %s', async (payment, money) => {
    answers(200, { status: 'cancelled', payment });

    expect(await cancelOrder(null, form())).toEqual({ kind: 'cancelled', money });
  });

  it.each([
    [409, 'ORDER_CANNOT_CANCEL'],
    [403, 'READ_ONLY'],
  ])('says why after a %i %s', async (status, code) => {
    answers(status, { code });

    expect(await cancelOrder(null, form())).toEqual({ kind: 'error', error: code });
  });
});
