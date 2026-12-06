import { inspect } from 'node:util';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addVariant,
  changeStock,
  createProduct,
  saveDetails,
  saveVariant,
  setVisibility,
} from './products-actions';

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
const SLUG = 'hand-painted-mug';
const SKU = 'HAND-PAINTED-MUG-BLUE';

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

function form(fields: Record<string, string | string[]> = {}, lang = 'en') {
  const data = new FormData();
  const all = { lang, slug: SLUG, sku: SKU, ...fields };
  for (const [name, value] of Object.entries(all)) {
    for (const one of [value].flat()) data.append(name, one);
  }
  return data;
}

const DETAILS = {
  nameEn: 'Mug',
  nameAr: 'كوب',
  descriptionEn: 'A mug.',
  descriptionAr: 'كوب.',
  price: '45.50',
  tags: ['occasion:eid'],
  basedOn: '2026-12-06T10:00:00.000Z',
};
const VARIANT = {
  variantNameEn: 'Blue',
  variantNameAr: 'أزرق',
  colorHex: '#0000ff',
  stock: '12',
};
const PRODUCT = { slug: SLUG, variants: [{ sku: SKU, stock: 17 }] };

const sentBody = (fetch: ReturnType<typeof apiAnswers>) =>
  JSON.parse(String(fetch.mock.calls[0]?.[1]?.body)) as unknown;

describe('adding a product', () => {
  it('sends the price in fils with the first variant, then opens the new product', async () => {
    const fetch = answers(201, PRODUCT);

    await expect(
      createProduct(null, form({ ...DETAILS, ...VARIANT, sku: 'new-mug' }, 'ar')),
    ).rejects.toThrow(`redirect:/ar/admin/products/${SLUG}?added=1`);

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url?.href).toBe('http://127.0.0.1:3001/admin/products?lang=ar');
    expect(init?.method).toBe('POST');
    expect(init?.headers).toMatchObject({ 'x-staff-token': TOKEN });
    expect(sentBody(fetch)).toEqual({
      nameEn: 'Mug',
      nameAr: 'كوب',
      descriptionEn: 'A mug.',
      descriptionAr: 'كوب.',
      priceFils: 4550,
      tags: ['occasion:eid'],
      variant: {
        sku: 'new-mug',
        nameEn: 'Blue',
        nameAr: 'أزرق',
        colorHex: '#0000ff',
        stock: 12,
      },
    });
    expect(request.revalidate).toHaveBeenCalledWith('/ar/admin/products');
  });

  it('does not ask the API when the price cannot be read, and names the field', async () => {
    const fetch = answers(201, PRODUCT);

    const state = await createProduct(null, form({ ...DETAILS, ...VARIANT, price: '1,5' }));

    expect(state).toEqual({ kind: 'error', error: 'PRICE_INVALID', fields: ['price'] });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('does not ask the API when the starting stock cannot be read', async () => {
    const fetch = answers(201, PRODUCT);

    const state = await createProduct(null, form({ ...DETAILS, ...VARIANT, stock: 'x' }));

    expect(state).toEqual({ kind: 'error', error: 'STOCK_INVALID', fields: ['stock'] });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [409, 'PRODUCT_NAME_TAKEN'],
    [409, 'SKU_TAKEN'],
    [400, 'NAME_HAS_NO_LETTERS'],
    [400, 'TAG_NOT_FOUND'],
    [403, 'READ_ONLY'],
  ])('says why after a %i %s', async (status, code) => {
    answers(status, { code });

    expect(await createProduct(null, form({ ...DETAILS, ...VARIANT }))).toEqual({
      kind: 'error',
      error: code,
      fields: [],
    });
  });

  it("names the form's fields when the API says which were wrong", async () => {
    answers(400, {
      code: 'VALIDATION_FAILED',
      errors: [{ field: 'priceFils' }, { field: 'nameEn' }, { field: 'nameEn' }],
    });

    const state = await createProduct(null, form({ ...DETAILS, ...VARIANT }));

    expect(state).toMatchObject({
      error: 'VALIDATION_FAILED',
      fields: ['price', 'nameEn', 'nameEn'],
    });
  });
});

describe('saving the details', () => {
  it('sends the time of the page it was shown on, and says it was saved', async () => {
    const fetch = answers(200, PRODUCT);

    expect(await saveDetails(null, form(DETAILS))).toEqual({ kind: 'saved', what: 'details' });

    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url?.pathname).toBe(`/admin/products/${SLUG}`);
    expect(init?.method).toBe('PATCH');
    expect(sentBody(fetch)).toMatchObject({ basedOn: '2026-12-06T10:00:00.000Z', priceFils: 4550 });
  });

  it('shows the pages again as the product is, whatever the answer', async () => {
    answers(409, { code: 'PRODUCT_CHANGED' });

    const state = await saveDetails(null, form(DETAILS));

    expect(state).toMatchObject({ kind: 'error', error: 'PRODUCT_CHANGED' });
    expect(request.revalidate).toHaveBeenCalledWith(`/en/admin/products/${SLUG}`);
    expect(request.revalidate).toHaveBeenCalledWith('/en/admin/products');
  });

  it('never puts anything but a product address into the address', async () => {
    const fetch = answers(200, {});

    for (const slug of ['../auth/logout', 'a/hide', '', 'Upper', 'x'.repeat(300)]) {
      expect(await saveDetails(null, form({ ...DETAILS, slug }))).toEqual({
        kind: 'error',
        error: 'PRODUCT_NOT_FOUND',
        fields: [],
      });
    }
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('showing and hiding', () => {
  it.each([
    ['true', 'show', 'shown'],
    ['false', 'hide', 'hidden'],
  ] as const)('asks to make visible=%s with /%s', async (visible, step, what) => {
    const fetch = answers(200, PRODUCT);

    expect(await setVisibility(null, form({ visible }))).toEqual({ kind: 'saved', what });

    expect(fetch.mock.calls[0]?.[0]?.pathname).toBe(`/admin/products/${SLUG}/${step}`);
    expect(fetch.mock.calls[0]?.[1]?.body).toBeUndefined();
  });

  it('hides by default, so that nothing but "true" shows a product', async () => {
    const fetch = answers(200, PRODUCT);

    await setVisibility(null, form({ visible: 'yes' }));

    expect(fetch.mock.calls[0]?.[0]?.pathname).toBe(`/admin/products/${SLUG}/hide`);
  });
});

describe('variants', () => {
  it('adds one with its SKU and stock', async () => {
    const fetch = answers(201, PRODUCT);

    expect(await addVariant(null, form({ ...VARIANT, sku: 'MUG-RED' }))).toEqual({
      kind: 'saved',
      what: 'variantAdded',
    });

    expect(fetch.mock.calls[0]?.[0]?.pathname).toBe(`/admin/products/${SLUG}/variants`);
    expect(sentBody(fetch)).toEqual({
      sku: 'MUG-RED',
      nameEn: 'Blue',
      nameAr: 'أزرق',
      colorHex: '#0000ff',
      stock: 12,
    });
  });

  it('changes names and color without sending stock or an SKU in the body', async () => {
    const fetch = answers(200, PRODUCT);

    expect(await saveVariant(null, form({ ...VARIANT, noColor: 'on' }))).toEqual({
      kind: 'saved',
      what: 'variantSaved',
    });

    expect(fetch.mock.calls[0]?.[0]?.pathname).toBe(`/admin/products/${SLUG}/variants/${SKU}`);
    expect(fetch.mock.calls[0]?.[1]?.method).toBe('PATCH');
    expect(sentBody(fetch)).toEqual({ nameEn: 'Blue', nameAr: 'أزرق', colorHex: null });
  });

  it('never puts anything but an SKU into the address', async () => {
    const fetch = answers(200, {});

    for (const sku of ['../x', 'a/stock', '', 'lower', 'A'.repeat(61)]) {
      expect(await saveVariant(null, form({ ...VARIANT, sku }))).toMatchObject({
        error: 'VARIANT_NOT_FOUND',
      });
      expect(await changeStock(null, form({ amount: '1', sku }))).toMatchObject({
        error: 'VARIANT_NOT_FOUND',
      });
    }
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('stock', () => {
  it('sends a number to add, and says what is in stock now', async () => {
    const fetch = answers(200, PRODUCT);

    expect(await changeStock(null, form({ amount: '5', direction: 'add' }))).toEqual({
      kind: 'saved',
      what: 'stock',
      stock: 17,
    });

    expect(fetch.mock.calls[0]?.[0]?.pathname).toBe(
      `/admin/products/${SLUG}/variants/${SKU}/stock`,
    );
    expect(sentBody(fetch)).toEqual({ change: 5 });
  });

  it('sends a number to remove, as a negative change, never a new total', async () => {
    const fetch = answers(200, PRODUCT);

    await changeStock(null, form({ amount: '3', direction: 'remove', stock: '999' }));

    expect(sentBody(fetch)).toEqual({ change: -3 });
  });

  it('does not ask the API for a number it cannot read', async () => {
    const fetch = answers(200, PRODUCT);

    expect(await changeStock(null, form({ amount: '0' }))).toEqual({
      kind: 'error',
      error: 'AMOUNT_INVALID',
      fields: ['amount'],
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [409, 'STOCK_BELOW_ZERO'],
    [409, 'STOCK_TOO_HIGH'],
    [404, 'VARIANT_NOT_FOUND'],
  ])('says why after a %i %s', async (status, code) => {
    answers(status, { code });

    expect(await changeStock(null, form({ amount: '3', direction: 'remove' }))).toMatchObject({
      kind: 'error',
      error: code,
    });
  });
});

describe('every action', () => {
  const calls = [
    () => createProduct(null, form({ ...DETAILS, ...VARIANT })),
    () => saveDetails(null, form(DETAILS)),
    () => setVisibility(null, form({ visible: 'true' })),
    () => addVariant(null, form(VARIANT)),
    () => saveVariant(null, form(VARIANT)),
    () => changeStock(null, form({ amount: '1' })),
  ];

  it.each([
    [503, {}],
    [500, { code: 'INTERNAL_ERROR' }],
    [409, { code: 'SOMETHING_NEW' }],
    [502, {}],
  ])('says it could not save after a %i', async (status, body) => {
    for (const call of calls) {
      answers(status, body);
      await expect(call()).resolves.toEqual({ kind: 'error', error: 'UNAVAILABLE', fields: [] });
    }
  });

  it('says it could not save when the API cannot be reached', async () => {
    for (const call of calls) {
      apiAnswers(async () => {
        throw new Error('connect ECONNREFUSED');
      });
      await expect(call()).resolves.toEqual({ kind: 'error', error: 'UNAVAILABLE', fields: [] });
    }
  });

  it('leaves for the login page when the session has ended', async () => {
    for (const call of calls) {
      answers(401, { code: 'NOT_LOGGED_IN' });
      await expect(call()).rejects.toThrow('redirect:/en/admin/login');
    }
  });

  it('leaves for the login page without asking when there is no session', async () => {
    request.cookies.clear();
    const fetch = answers(200, {});

    for (const call of calls) {
      await expect(call()).rejects.toThrow('redirect:/en/admin/login');
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it('logs neither the session nor what was typed nor what the API sent', async () => {
    apiAnswers(async () => Response.json({ message: 'Secret mug words' }, { status: 500 }));

    for (const call of calls) await call();

    const seen = inspect(logged.mock.calls, { depth: 8 });
    expect(seen).not.toContain(TOKEN);
    expect(seen).not.toContain('Secret mug words');
    expect(seen).not.toContain('A mug.');
  });
});
