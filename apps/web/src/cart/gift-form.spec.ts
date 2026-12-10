import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendGiftForm } from './gift-form';
import type { GiftFormState } from './state';

vi.mock('next/headers', () => ({
  cookies: async () => ({ get: () => undefined, set: () => undefined }),
  headers: async () => new Headers(),
}));
vi.mock('next/cache', () => ({ refresh: () => undefined }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function apiAnswers(body: unknown) {
  const fetch = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>(async () =>
    Response.json(body),
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function send(fields: Record<string, string>, previous: GiftFormState = null) {
  const form = new FormData();
  const all = { lang: 'en', sku: 'MUG-RED', product: 'mug', quantity: '1', ...fields };
  for (const [name, value] of Object.entries(all)) form.set(name, value);
  return sendGiftForm(previous, form);
}

const values = { sku: 'MUG-RED', wrap: '', message: '', quantity: 1 };
const offered: GiftFormState = {
  add: null,
  card: { values, recipient: '', occasion: '', suggestion: 'Enjoy!', used: false, error: null },
};

describe("a gift's form", () => {
  it('adds the gift when no other button was pressed', async () => {
    const fetch = apiAnswers({ items: [], count: 1, totalFils: 0 });

    const state = await send({ message: 'Hi' });

    expect(fetch.mock.calls[0]?.[0].pathname).toBe('/cart/items');
    expect(state).toMatchObject({ add: { status: 'added', count: 1 }, card: null });
  });

  it('asks Farfoor for a card message when its button was pressed', async () => {
    const fetch = apiAnswers({ message: 'Enjoy!' });

    const state = await send({ intent: 'write', message: 'Hi' });

    expect(fetch.mock.calls[0]?.[0].pathname).toBe('/farfoor/card-message');
    expect(state).toMatchObject({ add: null, card: { suggestion: 'Enjoy!' } });
  });

  it('puts the suggestion in the card for "Use it", asking nothing', async () => {
    const fetch = apiAnswers({});

    const state = await send({ intent: 'use', suggestion: 'Enjoy!', message: 'Hi' });

    expect(fetch).not.toHaveBeenCalled();
    expect(state).toMatchObject({ add: null, card: { values: { message: 'Enjoy!' }, used: true } });
  });

  it('clears the suggestion once the gift is added', async () => {
    apiAnswers({ items: [], count: 1, totalFils: 0 });

    expect(await send({}, offered)).toMatchObject({ card: null });
  });

  it('keeps the suggestion when the gift could not be added', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ code: 'QUANTITY_LIMIT' }, { status: 409 })),
    );

    const state = await send({}, offered);

    expect(state).toMatchObject({ add: { status: 'error', error: 'QUANTITY_LIMIT' } });
    expect(state?.card).toEqual(offered?.card);
  });
});
