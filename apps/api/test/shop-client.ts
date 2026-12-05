// What the shopping tests share: calling the API as a visitor, and making gifts of their
// own to change.
import { expect } from 'vitest';
import type { CartResponse } from '../src/cart/dto/responses.js';
import { GiftWrap, Product, ProductVariant } from '../src/catalog/entities/index.js';
import type { createTemporaryDatabase } from './temporary-database.js';

export const CANDLE = 'COZY-CANDLE-SET-BER';
export const MUG = 'HAND-PAINTED-MUG-MNT';

export interface ErrorBody {
  code: string;
  errors?: { field: string }[];
}

export interface Options {
  token?: string | null;
  body?: unknown;
  /** The visitor the web server says the request is from. */
  visitor?: string;
  at?: string;
}

type Database = Awaited<ReturnType<typeof createTemporaryDatabase>>;

/** Takes functions, because the database and the application start after the tests load. */
export function shopClient(database: () => Database, origin: () => string) {
  const em = () => database().orm.em.fork();

  // Each request comes from its own visitor, so that only the limit tests reach a limit.
  let visitors = 0;
  const nextVisitor = () => {
    visitors += 1;
    return `10.1.${Math.floor(visitors / 250)}.${(visitors % 250) + 1}`;
  };

  async function call<Body = CartResponse>(method: string, path: string, options: Options = {}) {
    const { token, body, visitor = nextVisitor(), at = origin() } = options;
    const response = await fetch(`${at}${path}`, {
      method,
      headers: {
        'x-forwarded-for': visitor,
        ...(token && { 'x-cart-token': token }),
        ...(body !== undefined && { 'content-type': 'application/json' }),
      },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    });
    return {
      status: response.status,
      token: response.headers.get('x-cart-token'),
      retryAfter: response.headers.get('retry-after'),
      body: (await response.json()) as Body,
    };
  }

  const add = (item: object, token?: string | null) =>
    call('POST', '/cart/items', { token, body: item });

  const refused = async (method: string, path: string, options: Options) => {
    const { status, body } = await call<ErrorBody>(method, path, options);
    return [status, body.code];
  };

  const view = async (token?: string | null, lang = 'en') =>
    (await call('GET', `/cart?lang=${lang}`, { token })).body;

  /** Makes a box holding one line, and gives its token and that line's id. */
  async function newBox(item: object = { sku: CANDLE }) {
    const { status, token, body } = await add(item);
    expect(status, JSON.stringify(body)).toBe(201);
    return { token: token as string, id: body.items[0]?.id as number };
  }

  let gifts = 0;
  /** A gift of its own, so that a test can change it. */
  async function makeGift({ stock = 50, priceFils = 100_00 } = {}) {
    gifts += 1;
    const fork = em();
    const product = fork.create(Product, {
      slug: `test-gift-${gifts}`,
      nameEn: 'Test gift',
      nameAr: 'هدية للاختبار',
      descriptionEn: 'Test.',
      descriptionAr: 'اختبار',
      priceFils,
    });
    const variant = fork.create(ProductVariant, {
      product,
      sku: `TEST-GIFT-${gifts}`,
      nameEn: 'Standard',
      nameAr: 'قياسي',
      colorHex: null,
      stock,
    });
    await fork.flush();
    const change = async (values: { stock?: number; priceFils?: number; isActive?: boolean }) => {
      const { stock: newStock, ...productValues } = values;
      if (newStock !== undefined) {
        await em().nativeUpdate(ProductVariant, { id: variant.id }, { stock: newStock });
      }
      if (Object.keys(productValues).length > 0) {
        await em().nativeUpdate(Product, { id: product.id }, productValues);
      }
    };
    const stockNow = async () => (await em().findOneOrFail(ProductVariant, variant.id)).stock;
    return {
      sku: variant.sku,
      variantId: variant.id,
      productId: product.id,
      change,
      stockNow,
    };
  }

  async function makeWrap(slug: string, isActive: boolean) {
    const fork = em();
    const wrap = fork.create(GiftWrap, {
      slug,
      nameEn: slug,
      nameAr: 'تغليف',
      priceFils: 5_00,
      isActive,
    });
    await fork.flush();
    return wrap.id;
  }

  return { em, call, add, refused, view, newBox, makeGift, makeWrap, nextVisitor };
}
