import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { payOrder } from './actions';

const request = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  headers: new Headers(),
  refresh: vi.fn(),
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
vi.mock('next/cache', () => ({ refresh: request.refresh }));
vi.mock('next/navigation', () => ({ redirect: request.redirect }));

const TOKEN = 'a'.repeat(43);
const NUMBER = 'FR-0123456789';
const PAGE = 'https://checkout.stripe.com/c/pay/cs_test_1';

beforeEach(() => {
  request.cookies.set('farha_box', TOKEN);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  request.cookies.clear();
  request.headers = new Headers();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function apiAnswers(status: number, body: unknown) {
  const fetch = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(async () =>
    Response.json(body, { status }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function press(number = NUMBER, lang = 'en') {
  const form = new FormData();
  form.set('number', number);
  form.set('lang', lang);
  // Anything else a browser might add must go nowhere.
  form.set('amountFils', '1');
  return payOrder(null, form);
}

describe('pressing "Pay now"', () => {
  it('leaves for the page the API gives, sending no amount', async () => {
    vi.stubEnv('WEB_BEHIND_PROXY', 'true');
    request.headers.set('x-forwarded-for', '203.0.113.7');
    const fetch = apiAnswers(200, { url: PAGE });

    await expect(press(NUMBER, 'ar')).rejects.toThrow(`redirect:${PAGE}`);

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(`${url?.pathname}${url?.search}`).toBe(`/orders/${NUMBER}/pay?lang=ar`);
    expect(init?.method).toBe('POST');
    expect(init?.headers).toEqual({ 'x-cart-token': TOKEN, 'x-forwarded-for': '203.0.113.7' });
    expect(init?.body).toBeUndefined();
  });

  it.each(['', '../cart', 'FR-123', `${NUMBER}?lang=fr`])(
    'never sends the number %j to the API',
    async (number) => {
      const fetch = apiAnswers(200, { url: PAGE });

      expect(await press(number)).toEqual({ error: 'ORDER_NOT_PAYABLE' });
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it.each(['javascript:alert(1)', 'data:text/html,x', '/en/shop', '', 7, undefined])(
    'does not leave for %j',
    async (address) => {
      apiAnswers(200, { url: address });

      expect(await press()).toEqual({ error: 'UNAVAILABLE' });
      expect(request.redirect).not.toHaveBeenCalled();
    },
  );

  it.each([
    [409, 'ORDER_NOT_PAYABLE', 'ORDER_NOT_PAYABLE', 1],
    [429, 'TOO_MANY_REQUESTS', 'TOO_MANY_REQUESTS', 0],
    [503, 'PAYMENT_UNAVAILABLE', 'UNAVAILABLE', 0],
    // The browser has another gift box now: trying again would never work.
    [404, 'ORDER_NOT_FOUND', 'ORDER_NOT_FOUND', 0],
  ])('says why after a %i %s', async (status, code, error, redraws) => {
    apiAnswers(status, { code });

    expect(await press()).toEqual({ error });
    // Only a changed order is read again.
    expect(request.refresh).toHaveBeenCalledTimes(redraws);
  });
});
