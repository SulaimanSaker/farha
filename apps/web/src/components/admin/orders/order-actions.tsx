'use client';

import { useActionState } from 'react';
import type { AdminOrder } from '../../../api/admin-orders';
import { advanceOrder, cancelOrder } from '../../../admin/orders-actions';
import type { OrderActionState } from '../../../admin/orders-state';
import { keepingInput } from '../../../cart/submit';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { formatPrice } from '../../../i18n/format';
import { DANGER_BUTTON, ERROR, MAIN_BUTTON } from '../../cart/styles';

/**
 * The next step and the cancel button. The API refuses both for the demo; this only does
 * not offer them. Both forms work without JavaScript, and the cancel one asks first
 * without it too, by being a block that opens.
 */
export function OrderActions({
  locale,
  order,
  canChange,
}: {
  locale: Locale;
  order: AdminOrder;
  canChange: boolean;
}) {
  const text = getDictionary(locale);
  const [moved, moveAction, moving] = useActionState(advanceOrder, null);
  const [cancelled, cancelAction, cancelling] = useActionState(cancelOrder, null);
  const pending = moving || cancelling;
  const fields = (
    <>
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="number" value={order.number} />
    </>
  );
  const warning =
    order.payment === 'paid'
      ? text.cancelWarningPaid.replace('{amount}', formatPrice(order.totalFils, locale))
      : order.payment === 'review'
        ? text.cancelWarningReview
        : text.cancelWarningUnpaid;

  return (
    <section aria-labelledby="actions" className="flex flex-col gap-4 rounded-2xl bg-white p-5">
      <h2 id="actions" className="font-display text-2xl font-extrabold">
        {text.actionsTitle}
      </h2>

      <div role="status" className="flex flex-col gap-2">
        {!pending && [moved, cancelled].map((state, index) => describe(state, text, index))}
      </div>

      {!canChange && (order.next || order.canCancel) && (
        <p className="text-muted">{text.demoActionsNote}</p>
      )}

      {canChange && order.next && (
        <form
          action={moveAction}
          onSubmit={keepingInput((data) => {
            if (!pending) moveAction(data);
          })}
        >
          {fields}
          <input type="hidden" name="from" value={order.status} />
          <button type="submit" aria-disabled={pending || undefined} className={MAIN_BUTTON}>
            {moving ? text.savingOrder : text.advanceButtons[order.next as 'packed']}
          </button>
        </form>
      )}
      {canChange && !order.next && order.status === 'placed' && order.payment === 'unpaid' && (
        <p>{text.waitingForPayment}</p>
      )}

      {canChange && order.canCancel && (
        <details className="border-plum rounded-2xl border-2 p-4">
          <summary className="focus-visible:outline-grape min-h-11 cursor-pointer font-bold">
            {text.cancelOrderSummary}
          </summary>
          <form
            action={cancelAction}
            onSubmit={keepingInput((data) => {
              if (!pending) cancelAction(data);
            })}
            className="mt-3 flex flex-col gap-3"
          >
            {fields}
            <p>{warning}</p>
            <button type="submit" aria-disabled={pending || undefined} className={DANGER_BUTTON}>
              {cancelling ? text.cancellingOrder : text.cancelConfirm}
            </button>
          </form>
        </details>
      )}
    </section>
  );
}

function describe(state: OrderActionState, text: ReturnType<typeof getDictionary>, key: number) {
  if (!state) return null;
  if (state.kind === 'error') {
    return (
      <p key={key} className={ERROR}>
        {text.adminOrderErrors[state.error]}
      </p>
    );
  }
  const message =
    state.kind === 'moved'
      ? text.orderMoved.replace('{status}', text.orderStatuses[state.status])
      : text.orderCancelledResult[state.money];
  return (
    <p key={key} className="bg-mint rounded-2xl px-4 py-3 font-medium">
      {message}
    </p>
  );
}
