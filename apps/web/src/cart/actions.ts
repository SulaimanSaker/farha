'use server';

// The gift box forms post here. Everything exported is a public endpoint, so the form's
// fields are treated as anything at all; the API checks them again.
import { refresh } from 'next/cache';
import { headers } from 'next/headers';
import { type CartChange, changeCart } from '../api/cart';
import { DEFAULT_LOCALE, hasLocale, type Locale } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import type { AddState, AddValues, BoxError, ChangeState } from './state';
import { readBoxToken, saveBoxToken } from './token';
import { visitorAddress } from './visitor';

const LINE_ID = /^[1-9]\d{0,8}$/;

const field = (form: FormData, name: string): string => {
  const value = form.get(name);
  return typeof value === 'string' ? value : '';
};

function localeOf(form: FormData): Locale {
  const lang = field(form, 'lang');
  return hasLocale(lang) ? lang : DEFAULT_LOCALE;
}

function toBoxError(code: string, fields: string[]): BoxError {
  if (code === 'VALIDATION_FAILED' && fields.includes('message')) return 'MESSAGE_TOO_LONG';
  return Object.hasOwn(getDictionary(DEFAULT_LOCALE).boxErrors, code)
    ? (code as BoxError)
    : 'UNAVAILABLE';
}

/**
 * Sends one change, keeps a new box's token and redraws the page when it may have changed.
 * The page is left alone for the errors in `keepPage`, where redrawing would replace the
 * form, and what was typed, with an error page.
 */
async function send(change: Omit<CartChange, 'token' | 'visitor'>, keepPage: BoxError[]) {
  const visitor = visitorAddress(
    (await headers()).get('x-forwarded-for'),
    process.env['WEB_BEHIND_PROXY'] === 'true',
  );
  const result = await changeCart({ ...change, token: await readBoxToken(), visitor });
  if (result.ok && result.newToken) await saveBoxToken(result.newToken);
  const error = result.ok ? null : toBoxError(result.code, result.fields);
  if (!error || !keepPage.includes(error)) refresh();
  return { result, error };
}

export async function addToBox(_previous: AddState, form: FormData): Promise<AddState> {
  const values: AddValues = {
    sku: field(form, 'sku'),
    wrap: field(form, 'wrap'),
    message: field(form, 'message'),
    quantity: Number(field(form, 'quantity')),
  };
  const { result, error } = await send(
    {
      method: 'POST',
      path: '/cart/items',
      locale: localeOf(form),
      // No price: the API decides every price.
      body: {
        sku: values.sku,
        quantity: values.quantity,
        wrap: values.wrap || null,
        message: values.message || null,
      },
    },
    // A gift no longer sold has no page.
    ['UNAVAILABLE', 'GIFT_NOT_FOUND'],
  );
  if (result.ok) return { status: 'added', count: result.cart.count, values };
  return { status: 'error', error: error ?? 'UNAVAILABLE', values };
}

/** Updates a line's quantity, or removes it, according to the button pressed. */
export async function changeBox(_previous: ChangeState, form: FormData): Promise<ChangeState> {
  const id = field(form, 'id');
  // The id becomes part of an address, so nothing but digits may pass.
  if (!LINE_ID.test(id)) return { status: 'error', error: 'CART_ITEM_NOT_FOUND', lineId: 0 };
  const lineId = Number(id);
  const removing = field(form, 'intent') === 'remove';

  const { result, error } = await send(
    {
      method: removing ? 'DELETE' : 'PATCH',
      path: `/cart/items/${id}`,
      locale: localeOf(form),
      body: removing ? undefined : { quantity: Number(field(form, 'quantity')) },
    },
    ['UNAVAILABLE'],
  );
  if (!result.ok) return { status: 'error', error: error ?? 'UNAVAILABLE', lineId };
  return { status: removing ? 'removed' : 'updated', count: result.cart.count, lineId };
}
