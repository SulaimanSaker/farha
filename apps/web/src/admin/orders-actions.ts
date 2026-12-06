'use server';

// The order buttons post here. The API decides everything, `DEMO` included: these actions
// only pass the request on, and say what came of it.
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { type AdminOrder } from '../api/admin-orders';
import { STAFF_TOKEN_HEADER } from '../api/auth';
import { sendChange } from '../api/change';
import { isOrderNumber, PAYMENT_TIMEOUT_MS } from '../api/orders';
import { currentVisitor, formField, formLocale } from '../cart/form-request';
import { DEFAULT_LOCALE, type Locale } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import type { OrderActionState, OrderError } from './orders-state';
import { readStaffToken } from './token';

const isOrderError = (code: string): code is OrderError =>
  Object.hasOwn(getDictionary(DEFAULT_LOCALE).adminOrderErrors, code);

type Step = 'advance' | 'cancel';

/** The API's answer to a step, or why it was not made. */
async function send(
  form: FormData,
  step: Step,
  body?: object,
): Promise<{ locale: Locale; result: OrderActionState; order?: AdminOrder }> {
  const locale = formLocale(form);
  const number = formField(form, 'number');
  const token = await readStaffToken();
  if (!token) redirect(`/${locale}/admin/login`);
  if (!isOrderNumber(number)) {
    return { locale, result: { kind: 'error', error: 'ORDER_NOT_FOUND' } };
  }

  const result = await sendChange<AdminOrder>({
    method: 'POST',
    path: `/admin/orders/${number}/${step}`,
    locale,
    token,
    tokenHeader: STAFF_TOKEN_HEADER,
    visitor: await currentVisitor(),
    body,
    // Cancelling waits while the API asks Stripe.
    timeoutMs: PAYMENT_TIMEOUT_MS,
  });
  // Whatever happened, the page is shown again as the order now is.
  revalidatePath(`/${locale}/admin/orders/${number}`);
  revalidatePath(`/${locale}/admin/orders`);
  if (result.ok) return { locale, result: null, order: result.body };
  if (result.code === 'NOT_LOGGED_IN') redirect(`/${locale}/admin/login`);
  const error = isOrderError(result.code) ? result.code : 'UNAVAILABLE';
  return { locale, result: { kind: 'error', error } };
}

export async function advanceOrder(
  _previous: OrderActionState,
  form: FormData,
): Promise<OrderActionState> {
  const { result, order } = await send(form, 'advance', { from: formField(form, 'from') });
  return order ? { kind: 'moved', status: order.status } : result;
}

export async function cancelOrder(
  _previous: OrderActionState,
  form: FormData,
): Promise<OrderActionState> {
  const { result, order } = await send(form, 'cancel');
  if (!order) return result;
  const money =
    order.payment === 'refunded'
      ? 'refunded'
      : order.payment === 'refunding'
        ? 'refunding'
        : 'none';
  return { kind: 'cancelled', money };
}
