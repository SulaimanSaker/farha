import { inspect } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { submitCheckout } from './actions';

const request = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  headers: new Headers(),
  set: vi.fn(),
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
    set: request.set,
  }),
  headers: async () => request.headers,
}));
vi.mock('next/cache', () => ({ refresh: request.refresh }));
vi.mock('next/navigation', () => ({ redirect: request.redirect }));

const TOKEN = 'a'.repeat(43);
const NUMBER = 'FR-0123456789';
const typed = {
  senderName: 'Private Sender',
  senderEmail: 'private@example.com',
  recipientName: 'Private Recipient',
  emirate: 'dubai',
  address: 'Private address 7',
};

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

function form(extra: Record<string, string> = {}) {
  const data = new FormData();
  const fields = { lang: 'ar', expectedTotalFils: '2500', ...typed, ...extra };
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

describe('placing an order', () => {
  it('sends what was typed and the total that was shown, and nothing else', async () => {
    const fetch = apiAnswers(201, { number: NUMBER });

    await expect(
      submitCheckout(null, form({ totalFils: '1', status: 'delivered' })),
    ).rejects.toThrow('redirect:');

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(`${url?.pathname}${url?.search}`).toBe('/checkout?lang=ar');
    expect(JSON.parse(String(init?.body))).toEqual({ ...typed, expectedTotalFils: 2500 });
    expect(init?.headers).toMatchObject({ 'x-cart-token': TOKEN });
  });

  it("passes on the visitor's address, for the checkout limit", async () => {
    vi.stubEnv('WEB_BEHIND_PROXY', 'true');
    request.headers = new Headers({ 'x-forwarded-for': '198.51.100.1, 203.0.113.9' });
    const fetch = apiAnswers(201, { number: NUMBER });

    await expect(submitCheckout(null, form())).rejects.toThrow('redirect:');

    expect(fetch.mock.calls[0]?.[1].headers).toMatchObject({ 'x-forwarded-for': '203.0.113.9' });
  });

  it('gives the cookie its full time again, then goes to the order', async () => {
    apiAnswers(201, { number: NUMBER });

    await expect(submitCheckout(null, form())).rejects.toThrow(`redirect:/ar/orders/${NUMBER}`);

    expect(request.set).toHaveBeenCalledWith(
      'farha_box',
      TOKEN,
      expect.objectContaining({ httpOnly: true, maxAge: 2_592_000 }),
    );
  });

  it.each([{}, { number: '../../shop' }, { number: 'FR-1?x=y' }])(
    'never goes to an address made from %j',
    async (body) => {
      apiAnswers(201, body);

      const state = await submitCheckout(null, form());

      expect(state?.error).toBe('UNAVAILABLE');
      expect(request.redirect).not.toHaveBeenCalled();
    },
  );

  it('names the refused fields and keeps what was typed', async () => {
    apiAnswers(400, {
      code: 'VALIDATION_FAILED',
      errors: [{ field: 'senderEmail' }, { field: 'address' }, { field: 'constructor' }],
    });

    const state = await submitCheckout(null, form());

    expect(state).toEqual({ values: typed, fields: ['senderEmail', 'address'], error: null });
  });

  it.each(['CART_EMPTY', 'CART_NOT_AVAILABLE', 'TOTAL_CHANGED', 'TOO_MANY_REQUESTS'])(
    'says %s and redraws the summary',
    async (code) => {
      apiAnswers(409, { code });

      const state = await submitCheckout(null, form());

      expect(state).toEqual({ values: typed, fields: [], error: code });
      expect(request.refresh).toHaveBeenCalled();
    },
  );

  it.each([
    ['cannot be reached', () => vi.fn().mockRejectedValue(new TypeError('fetch failed'))],
    ['fails', () => apiAnswers(500, { code: 'INTERNAL_ERROR' })],
    ['refuses a field we do not have', () => apiAnswers(400, { code: 'VALIDATION_FAILED' })],
  ])('keeps the page, and logs nothing typed, when the API %s', async (_case, api) => {
    vi.stubGlobal('fetch', api());

    const state = await submitCheckout(null, form());

    expect(state).toEqual({ values: typed, fields: [], error: 'UNAVAILABLE' });
    expect(request.refresh).not.toHaveBeenCalled();
    expect(request.set).not.toHaveBeenCalled();
    const logged = inspect(vi.mocked(console.error).mock.calls, { depth: Infinity });
    for (const value of Object.values(typed)) {
      if (value !== 'dubai') expect(logged).not.toContain(value);
    }
  });
});
