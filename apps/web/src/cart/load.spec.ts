import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadLastOrder } from './load';

const request = vi.hoisted(() => ({ token: undefined as string | undefined }));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: () => (request.token === undefined ? undefined : { value: request.token }),
  }),
}));
vi.mock('next/navigation', () => ({ unstable_rethrow: () => undefined }));

const TOKEN = 'a'.repeat(43);

beforeEach(() => {
  request.token = TOKEN;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function apiAnswers(answer: () => Promise<Response>) {
  const fetch = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(answer);
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe("a visitor's last order", () => {
  it('is asked for with the box', async () => {
    const fetch = apiAnswers(async () => Response.json({ number: 'FR-0123456789' }));

    expect(await loadLastOrder()).toBe('FR-0123456789');

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url?.pathname).toBe('/orders/latest');
    expect(init?.headers).toEqual({ 'x-cart-token': TOKEN });
  });

  it('costs no call to the API without a box', async () => {
    request.token = undefined;
    const fetch = apiAnswers(async () => Response.json({}));

    expect(await loadLastOrder()).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ['there is none', async () => Response.json({ code: 'ORDER_NOT_FOUND' }, { status: 404 })],
    ['the API fails', async () => Response.json({}, { status: 500 })],
    ['the API is down', async () => Promise.reject(new Error('down'))],
    ['the answer is no order number', async () => Response.json({ number: '../cart' })],
  ])('is left out when %s', async (_case, answer) => {
    apiAnswers(answer);

    expect(await loadLastOrder()).toBeNull();
  });
});
