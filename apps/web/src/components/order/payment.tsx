import type { OrderView } from '../../api/orders';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { PayButton } from './pay-button';

/** Stripe's own card number for tests. It moves no money. */
const TEST_CARD = '4242 4242 4242 4242';

/** How the shopper came back from Stripe's page. */
export type Returned = 'return' | 'cancelled';

/** What is left to do about paying an order that is not paid. */
export function Payment({
  locale,
  order,
  returned,
  unchecked,
}: {
  locale: Locale;
  order: OrderView;
  returned?: Returned;
  /** Stripe could not be asked how the payment went. */
  unchecked?: boolean;
}) {
  const text = getDictionary(locale);
  const ready = order.payment === 'ready';
  const [beforeCard, afterCard] = text.testCard.split('{card}');

  const afterReturn = () => {
    // Nothing to add when it is already known what became of the money.
    const known = order.payment === 'refunding' || order.payment === 'review';
    if (!returned || known || order.paymentStatus !== 'unpaid') return null;
    if (unchecked) return text.paymentUnchecked;
    if (!ready) return null;
    return returned === 'cancelled' ? text.notPaidYet : text.paymentNotSeen;
  };
  const note = afterReturn();

  return (
    <>
      {note && <p className="border-plum rounded-2xl border-2 bg-white px-4 py-3">{note}</p>}
      {order.payment === 'unavailable' && <p>{text.paymentOff}</p>}
      {ready && (
        <>
          <p>
            {beforeCard}
            <bdi dir="ltr" className="font-bold whitespace-nowrap">
              {TEST_CARD}
            </bdi>
            {afterCard}
          </p>
          <PayButton locale={locale} number={order.number} />
        </>
      )}
    </>
  );
}
