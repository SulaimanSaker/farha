'use server';

// The product forms post here. The API decides everything, `DEMO` included: these actions
// read what was typed, pass it on, and say what came of it.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { PRODUCT_SLUG, type AdminProduct } from '../api/admin-products';
import { STAFF_TOKEN_HEADER } from '../api/auth';
import { sendChange } from '../api/change';
import { currentVisitor, formField, formLocale } from '../cart/form-request';
import { DEFAULT_LOCALE, type Locale } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import {
  type Parsed,
  readDetails,
  readNewVariant,
  readStockChange,
  readVariantLook,
  renameFields,
} from './products-form';
import type { ProductActionState, ProductError, Saved } from './products-state';
import { readStaffToken } from './token';

const isProductError = (code: string): code is ProductError =>
  Object.hasOwn(getDictionary(DEFAULT_LOCALE).adminProductErrors, code);

// A variant's SKU, as the API makes it. Nothing else is put into an address.
const SKU = /^[A-Z0-9-]{1,60}$/;

const fail = (error: ProductError, fields: string[] = []): ProductActionState => ({
  kind: 'error',
  error,
  fields,
});

type Sent = { ok: true; product: AdminProduct } | { ok: false; state: ProductActionState };

interface Request {
  method: 'POST' | 'PATCH';
  locale: Locale;
  path: string;
  body?: object;
  /** The API's names for fields, as the form calls them. */
  rename?: Record<string, string>;
  /** The page of the product, shown again whatever happened. */
  slug?: string;
}

async function send(request: Request): Promise<Sent> {
  const { locale, slug, rename = {} } = request;
  const token = await readStaffToken();
  if (!token) redirect(`/${locale}/admin/login`);

  const result = await sendChange<AdminProduct>({
    method: request.method,
    path: request.path,
    locale,
    token,
    tokenHeader: STAFF_TOKEN_HEADER,
    visitor: await currentVisitor(),
    body: request.body,
  });
  // Whatever happened, the pages are shown again as the product now is.
  if (slug) revalidatePath(`/${locale}/admin/products/${slug}`);
  revalidatePath(`/${locale}/admin/products`);
  if (result.ok) return { ok: true, product: result.body };
  if (result.code === 'NOT_LOGGED_IN') redirect(`/${locale}/admin/login`);
  const error = isProductError(result.code) ? result.code : 'UNAVAILABLE';
  return { ok: false, state: fail(error, renameFields(result.fields, rename)) };
}

/** The product the form is about, or why there is none. */
function target(form: FormData): { locale: Locale; slug: string } | null {
  const slug = formField(form, 'slug');
  return PRODUCT_SLUG.test(slug) ? { locale: formLocale(form), slug } : null;
}

const refused = (parsed: Extract<Parsed<unknown>, { ok: false }>) =>
  fail(parsed.error, parsed.fields);

const saved = (what: Saved, stock?: number): ProductActionState => ({
  kind: 'saved',
  what,
  ...(stock !== undefined && { stock }),
});

// The API's names for what the forms call something else.
const DETAILS_FIELDS = { priceFils: 'price' };
const VARIANT_FIELDS = { nameEn: 'variantNameEn', nameAr: 'variantNameAr' };

export async function createProduct(
  _previous: ProductActionState,
  form: FormData,
): Promise<ProductActionState> {
  const locale = formLocale(form);
  const details = readDetails(form);
  if (!details.ok) return refused(details);
  const variant = readNewVariant(form);
  if (!variant.ok) return refused(variant);

  const sent = await send({
    method: 'POST',
    locale,
    path: '/admin/products',
    body: { ...details.value, variant: variant.value },
    // The first variant is nested in the body, so its mistakes come as one field, `variant`.
    rename: DETAILS_FIELDS,
  });
  if (!sent.ok) return sent.state;
  redirect(`/${locale}/admin/products/${sent.product.slug}?added=1`);
}

export async function saveDetails(
  _previous: ProductActionState,
  form: FormData,
): Promise<ProductActionState> {
  const product = target(form);
  if (!product) return fail('PRODUCT_NOT_FOUND');
  const details = readDetails(form);
  if (!details.ok) return refused(details);

  const sent = await send({
    method: 'PATCH',
    locale: product.locale,
    slug: product.slug,
    path: `/admin/products/${product.slug}`,
    body: { ...details.value, basedOn: formField(form, 'basedOn') },
    rename: DETAILS_FIELDS,
  });
  return sent.ok ? saved('details') : sent.state;
}

export async function setVisibility(
  _previous: ProductActionState,
  form: FormData,
): Promise<ProductActionState> {
  const product = target(form);
  if (!product) return fail('PRODUCT_NOT_FOUND');
  const visible = formField(form, 'visible') === 'true';

  const sent = await send({
    method: 'POST',
    locale: product.locale,
    slug: product.slug,
    path: `/admin/products/${product.slug}/${visible ? 'show' : 'hide'}`,
  });
  return sent.ok ? saved(visible ? 'shown' : 'hidden') : sent.state;
}

export async function addVariant(
  _previous: ProductActionState,
  form: FormData,
): Promise<ProductActionState> {
  const product = target(form);
  if (!product) return fail('PRODUCT_NOT_FOUND');
  const variant = readNewVariant(form);
  if (!variant.ok) return refused(variant);

  const sent = await send({
    method: 'POST',
    locale: product.locale,
    slug: product.slug,
    path: `/admin/products/${product.slug}/variants`,
    body: variant.value,
    rename: VARIANT_FIELDS,
  });
  return sent.ok ? saved('variantAdded') : sent.state;
}

export async function saveVariant(
  _previous: ProductActionState,
  form: FormData,
): Promise<ProductActionState> {
  const product = target(form);
  const sku = formField(form, 'sku');
  if (!product) return fail('PRODUCT_NOT_FOUND');
  if (!SKU.test(sku)) return fail('VARIANT_NOT_FOUND');

  const sent = await send({
    method: 'PATCH',
    locale: product.locale,
    slug: product.slug,
    path: `/admin/products/${product.slug}/variants/${sku}`,
    body: readVariantLook(form),
    rename: VARIANT_FIELDS,
  });
  return sent.ok ? saved('variantSaved') : sent.state;
}

export async function changeStock(
  _previous: ProductActionState,
  form: FormData,
): Promise<ProductActionState> {
  const product = target(form);
  const sku = formField(form, 'sku');
  if (!product) return fail('PRODUCT_NOT_FOUND');
  if (!SKU.test(sku)) return fail('VARIANT_NOT_FOUND');
  const change = readStockChange(form);
  if (!change.ok) return refused(change);

  const sent = await send({
    method: 'POST',
    locale: product.locale,
    slug: product.slug,
    path: `/admin/products/${product.slug}/variants/${sku}/stock`,
    body: { change: change.value },
  });
  if (!sent.ok) return sent.state;
  return saved('stock', sent.product.variants.find((variant) => variant.sku === sku)?.stock);
}
