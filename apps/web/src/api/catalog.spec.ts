import { afterEach, describe, expect, it, vi } from 'vitest';
import { getProduct } from './catalog';

afterEach(() => {
  vi.unstubAllGlobals();
});

function apiAnswers(status: number) {
  const fetch = vi.fn(async (url: URL) => {
    const response = new Response('{"slug":"mug"}', { status });
    Object.defineProperty(response, 'url', { value: url.href });
    return response;
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

describe('asking for one product', () => {
  it.each(['../tags', 'a/b', 'a?lang=fr', 'a#b', 'UPPER', '', 'x'.repeat(256)])(
    'never sends the address %j to the API',
    async (slug) => {
      const fetch = apiAnswers(200);

      expect(await getProduct(slug, 'en')).toBeNull();
      expect(fetch).not.toHaveBeenCalled();
    },
  );

  it('asks in the page’s language', async () => {
    const fetch = apiAnswers(200);

    expect(await getProduct('mug', 'ar')).toEqual({ slug: 'mug' });
    expect(String(fetch.mock.calls[0]?.[0])).toMatch(/\/products\/mug\?lang=ar$/);
  });

  it('tells a missing product from a failing API', async () => {
    apiAnswers(404);
    expect(await getProduct('mug', 'en')).toBeNull();

    apiAnswers(500);
    await expect(getProduct('mug', 'en')).rejects.toThrow('500');
  });
});
