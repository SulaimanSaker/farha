'use server';

// The checkout form posts here. It is a public endpoint, so the fields are treated as
// anything at all; the API checks them. What is typed is never logged or put in an address.
import { refresh } from 'next/cache';
import { redirect } from 'next/navigation';
import { sendChange } from '../api/change';
import { isOrderNumber, type Order } from '../api/orders';
import { currentVisitor, formField, formLocale } from '../cart/form-request';
import { readBoxToken, saveBoxToken } from '../cart/token';
import { DEFAULT_LOCALE } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import { CHECKOUT_FIELDS, type CheckoutError, type CheckoutState } from './state';

const isCheckoutError = (code: string): code is CheckoutError =>
  Object.hasOwn(getDictionary(DEFAULT_LOCALE).checkoutErrors, code);

/** Places the order and goes to its page, or says why it could not. */
export async function submitCheckout(
  _previous: CheckoutState,
  form: FormData,
): Promise<CheckoutState> {
  const locale = formLocale(form);
  const values = {
    senderName: formField(form, 'senderName'),
    senderEmail: formField(form, 'senderEmail'),
    recipientName: formField(form, 'recipientName'),
    emirate: formField(form, 'emirate'),
    address: formField(form, 'address'),
  };
  const token = await readBoxToken();
  const result = await sendChange<Order>({
    method: 'POST',
    path: '/checkout',
    locale,
    token,
    visitor: await currentVisitor(),
    // The total is only what was shown: the API compares it and works out its own.
    body: { ...values, expectedTotalFils: Number(formField(form, 'expectedTotalFils')) },
  });

  if (result.ok && isOrderNumber(result.body.number ?? '')) {
    // The order is read through this cookie, so it is given its full time again.
    if (token) await saveBoxToken(token);
    redirect(`/${locale}/orders/${result.body.number}`);
  }

  const code = result.ok ? 'UNAVAILABLE' : result.code;
  const fields = result.ok ? [] : CHECKOUT_FIELDS.filter((name) => result.fields.includes(name));
  if (fields.length > 0) return { values, fields, error: null };

  const error = isCheckoutError(code) ? code : 'UNAVAILABLE';
  // Redraws the summary when the box or its total changed. With no answer from the API,
  // redrawing would replace the form, and what was typed, with an error.
  if (error !== 'UNAVAILABLE') refresh();
  return { values, fields: [], error };
}
