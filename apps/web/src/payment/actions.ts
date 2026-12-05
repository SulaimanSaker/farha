'use server';

// The "Pay now" form posts here. It is a public endpoint, so the fields are treated as
// anything at all; the API checks who may pay. No amount is sent: the API decides it.
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { sendChange } from '../api/change';
import { isOrderNumber, PAYMENT_TIMEOUT_MS } from '../api/orders';
import { currentVisitor, formField, formLocale } from '../cart/form-request';
import { readBoxToken } from '../cart/token';
import { DEFAULT_LOCALE } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import type { PayError, PayState } from './state';

const isPayError = (code: string): code is PayError =>
  Object.hasOwn(getDictionary(DEFAULT_LOCALE).payErrors, code);

// Never a script or data address, whatever the API answered.
const isWebAddress = (address: unknown): address is string =>
  typeof address === 'string' && ['https:', 'http:'].includes(URL.parse(address)?.protocol ?? '');

/** Leaves for the order's Stripe page, or says why it could not. */
export async function payOrder(_previous: PayState, form: FormData): Promise<PayState> {
  const number = formField(form, 'number');
  // The number becomes part of an address, so nothing else may pass.
  if (!isOrderNumber(number)) return { error: 'ORDER_NOT_PAYABLE' };
  const result = await sendChange<{ url?: unknown }>({
    method: 'POST',
    path: `/orders/${number}/pay`,
    locale: formLocale(form),
    token: await readBoxToken(),
    visitor: await currentVisitor(),
    timeoutMs: PAYMENT_TIMEOUT_MS,
  });
  if (result.ok && isWebAddress(result.body.url)) redirect(result.body.url);

  const code = result.ok ? 'UNAVAILABLE' : result.code;
  const error = isPayError(code) ? code : 'UNAVAILABLE';
  // The order is no longer what the page shows, perhaps paid meanwhile.
  if (error === 'ORDER_NOT_PAYABLE') refresh();
  return { error };
}
