'use client';

import { useActionState } from 'react';
import { keepingInput } from '../../cart/submit';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { payOrder } from '../../payment/actions';
import { ERROR, MAIN_BUTTON } from '../cart/styles';

/** Sends the shopper to Stripe to pay. Works without JavaScript. */
export function PayButton({ locale, number }: { locale: Locale; number: string }) {
  const text = getDictionary(locale);
  const [state, action, pending] = useActionState(payOrder, null);

  return (
    <form
      action={action}
      onSubmit={keepingInput((data) => {
        if (!pending) action(data);
      })}
    >
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="number" value={number} />
      <div role="alert">
        {!pending && state && <p className={`${ERROR} mb-4`}>{text.payErrors[state.error]}</p>}
      </div>
      <p role="status" className="sr-only">
        {pending ? text.openingPayment : ''}
      </p>
      <button
        type="submit"
        aria-disabled={pending || undefined}
        className={`${MAIN_BUTTON} w-full`}
      >
        {pending ? text.openingPayment : text.payNow}
      </button>
    </form>
  );
}
