import { inspect } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addToBox, changeBox } from './actions';

// What Next.js would give a server action: the request's cookies and headers.
const request = vi.hoisted(() => ({
  cookies: new Map<string, string>(),
  set: vi.fn(),
  headers: new Headers(),
  refresh: vi.fn(),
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

const TOKEN = 'a'.repeat(43);

beforeEach(() => {
  request.cookies.clear();
  request.headers = new Headers();
  request.set.mockClear();
  request.refresh.mockClear();
  // The API client logs what fails; the tests make things fail on purpose.
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function apiAnswers(status: number, body: unknown, headers: Record<string, string> = {}) {
  const fetch = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(async () =>
    Response.json(body, { status, headers }),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

/** The address, method, headers and body of the first request to the API. */
function sent(fetch: ReturnType<typeof apiAnswers>) {
  const [url, init] = fetch.mock.calls[0] ?? [];
  return {
    address: `${url?.pathname}${url?.search}`,
    method: init?.method,
    headers: init?.headers as Record<string, string>,
    body: init?.body ? (JSON.parse(String(init.body)) as unknown) : undefined,
  };
}

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};

const gift = { lang: 'ar', sku: 'MUG-RED', quantity: '2', wrap: '', message: '' };
const cart = { items: [], count: 2, totalFils: 100 };

describe('adding to the box', () => {
  it('sends the choice, and no price whatever the form held', async () => {
    const fetch = apiAnswers(201, cart);

    await addToBox(null, form({ ...gift, priceFils: '1', totalFils: '1' }));

    expect(sent(fetch)).toMatchObject({ address: '/cart/items?lang=ar', method: 'POST' });
    expect(sent(fetch).body).toEqual({ sku: 'MUG-RED', quantity: 2, wrap: null, message: null });
  });

  it('keeps the token of a new box in a cookie scripts cannot read', async () => {
    apiAnswers(201, cart, { 'x-cart-token': TOKEN });

    const state = await addToBox(null, form(gift));

    expect(state).toMatchObject({ status: 'added', count: 2 });
    expect(request.set).toHaveBeenCalledWith('farha_box', TOKEN, {
      httpOnly: true,
      sameSite: 'lax',
      secure: false,
      path: '/',
      maxAge: 2_592_000,
    });
    expect(request.refresh).toHaveBeenCalled();
  });

  it('marks the cookie secure in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    apiAnswers(201, cart, { 'x-cart-token': TOKEN });

    await addToBox(null, form(gift));

    expect(request.set.mock.calls[0]?.[2]).toMatchObject({ secure: true });
  });

  it('sends the token it has, and sets no cookie without a new one', async () => {
    request.cookies.set('farha_box', TOKEN);
    const fetch = apiAnswers(201, cart);

    await addToBox(null, form(gift));

    expect(sent(fetch).headers['x-cart-token']).toBe(TOKEN);
    expect(request.set).not.toHaveBeenCalled();
  });

  it('does not send on a cookie that is no token', async () => {
    request.cookies.set('farha_box', 'nonsense');
    const fetch = apiAnswers(201, cart);

    await addToBox(null, form(gift));

    expect(sent(fetch).headers).not.toHaveProperty('x-cart-token');
  });

  it.each([
    ['says nothing of a visitor by default', undefined, undefined],
    ['passes on what our proxy saw', 'true', '203.0.113.9'],
  ])('%s', async (_case, behindProxy, address) => {
    vi.stubEnv('WEB_BEHIND_PROXY', behindProxy);
    request.headers = new Headers({ 'x-forwarded-for': '198.51.100.1, 203.0.113.9' });
    const fetch = apiAnswers(201, cart);

    await addToBox(null, form(gift));

    expect(sent(fetch).headers['x-forwarded-for']).toBe(address);
  });

  it.each([
    [409, { code: 'NOT_ENOUGH_STOCK' }, 'NOT_ENOUGH_STOCK'],
    [429, { code: 'TOO_MANY_REQUESTS' }, 'TOO_MANY_REQUESTS'],
    [400, { code: 'VALIDATION_FAILED', errors: [{ field: 'message' }] }, 'MESSAGE_TOO_LONG'],
    [400, { code: 'VALIDATION_FAILED', errors: [{ field: 'sku' }] }, 'UNAVAILABLE'],
    [418, { code: 'toString' }, 'UNAVAILABLE'],
    [500, { code: 'INTERNAL_ERROR' }, 'UNAVAILABLE'],
  ])('says why a %i %j was refused, keeping what was typed', async (status, body, error) => {
    apiAnswers(status, body);

    const state = await addToBox(null, form({ ...gift, message: 'For you', wrap: 'ribbon-box' }));

    expect(state).toEqual({
      status: 'error',
      error,
      values: { sku: 'MUG-RED', quantity: 2, wrap: 'ribbon-box', message: 'For you' },
    });
  });

  it.each([
    ['cannot be reached', () => vi.fn().mockRejectedValue(new TypeError('fetch failed'))],
    ['fails', () => apiAnswers(500, { code: 'INTERNAL_ERROR' })],
    ['answers without a code', () => apiAnswers(502, {})],
    ['sends no JSON', () => vi.fn(async () => new Response('<html>', { status: 502 }))],
  ])('keeps the page, and logs nothing typed, when the API %s', async (_case, api) => {
    vi.stubGlobal('fetch', api());

    const state = await addToBox(null, form({ ...gift, message: 'private words' }));

    expect(state).toMatchObject({ status: 'error', error: 'UNAVAILABLE' });
    expect(request.refresh).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
    // Everything the log would print, however deep it is nested.
    const logged = inspect(vi.mocked(console.error).mock.calls, { depth: Infinity });
    expect(logged).not.toContain('private words');
  });

  it('keeps the form when the gift is no longer sold, as redrawing would remove it', async () => {
    apiAnswers(404, { code: 'GIFT_NOT_FOUND' });

    const state = await addToBox(null, form(gift));

    expect(state).toMatchObject({ status: 'error', error: 'GIFT_NOT_FOUND' });
    expect(request.refresh).not.toHaveBeenCalled();
  });
});

describe('changing a line', () => {
  it('sends the new quantity', async () => {
    const fetch = apiAnswers(200, cart);

    const state = await changeBox(
      null,
      form({ lang: 'en', id: '7', quantity: '3', intent: 'update' }),
    );

    expect(sent(fetch)).toMatchObject({ address: '/cart/items/7?lang=en', method: 'PATCH' });
    expect(sent(fetch).body).toEqual({ quantity: 3 });
    expect(state).toEqual({ status: 'updated', count: 2, lineId: 7 });
  });

  it('removes the line when that button was pressed', async () => {
    const fetch = apiAnswers(200, cart);

    const state = await changeBox(
      null,
      form({ lang: 'en', id: '7', quantity: '3', intent: 'remove' }),
    );

    expect(sent(fetch)).toMatchObject({ method: 'DELETE', body: undefined });
    expect(state).toEqual({ status: 'removed', count: 2, lineId: 7 });
  });

  it.each(['', '0', '7/../../products', '7?lang=fr', '1e3'])(
    'never puts the id %j into an address',
    async (id) => {
      const fetch = apiAnswers(200, cart);

      const state = await changeBox(null, form({ lang: 'en', id, intent: 'remove' }));

      expect(state).toMatchObject({ status: 'error', error: 'CART_ITEM_NOT_FOUND' });
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it('takes an unknown language as English', async () => {
    const fetch = apiAnswers(200, cart);

    await changeBox(null, form({ lang: 'fr&x=1', id: '7', intent: 'remove' }));

    expect(sent(fetch).address).toBe('/cart/items/7?lang=en');
  });

  it('redraws the box when a gift in it is no longer sold', async () => {
    apiAnswers(404, { code: 'GIFT_NOT_FOUND' });

    await changeBox(null, form({ lang: 'en', id: '7', quantity: '3', intent: 'update' }));

    expect(request.refresh).toHaveBeenCalled();
  });

  it('redraws the page when the line is gone', async () => {
    apiAnswers(404, { code: 'CART_ITEM_NOT_FOUND' });

    const state = await changeBox(null, form({ lang: 'en', id: '7', intent: 'remove' }));

    expect(state).toEqual({ status: 'error', error: 'CART_ITEM_NOT_FOUND', lineId: 7 });
    expect(request.refresh).toHaveBeenCalled();
  });
});
