import { afterEach, describe, expect, it, vi } from 'vitest';
import { getProducts, type ProductDetail, type ProductSummary } from '../../api/catalog';
import { findRelated } from './related-gifts';

vi.mock('../../api/catalog', () => ({ getProducts: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

const product = (...moods: string[]) =>
  ({
    slug: 'own',
    tags: [
      { type: 'recipient', slug: 'mom', name: 'Mom' },
      ...moods.map((slug) => ({ type: 'mood', slug, name: slug })),
    ],
  }) as ProductDetail;

function apiLists(...slugs: string[]) {
  const items = slugs.map((slug) => ({ slug }) as ProductSummary);
  vi.mocked(getProducts).mockResolvedValue({ items, total: items.length, page: 1, pageSize: 5 });
}

describe('related gifts', () => {
  it('asks for gifts of the same moods, in the page’s language', async () => {
    apiLists('a');

    await findRelated(product('cozy-night', 'party-time'), 'ar');

    const params = vi.mocked(getProducts).mock.calls[0]?.[0];
    expect(String(params)).toBe('lang=ar&pageSize=5&mood=cozy-night&mood=party-time');
  });

  it('never suggests the gift itself, and shows at most four', async () => {
    apiLists('a', 'own', 'b', 'c', 'd');
    const slugs = (await findRelated(product('cozy-night'), 'en')).map((item) => item.slug);
    expect(slugs).toEqual(['a', 'b', 'c', 'd']);

    apiLists('a', 'b', 'c', 'd', 'e');
    expect(await findRelated(product('cozy-night'), 'en')).toHaveLength(4);
  });

  it('suggests nothing for a gift without a mood', async () => {
    expect(await findRelated(product(), 'en')).toEqual([]);
    expect(getProducts).not.toHaveBeenCalled();
  });

  it('is left out quietly when the list cannot load', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(getProducts).mockRejectedValue(new Error('down'));

    expect(await findRelated(product('cozy-night'), 'en')).toEqual([]);
  });
});
