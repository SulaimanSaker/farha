import type { Ref } from 'react';
import type { TrackedOrder } from '../../api/orders';
import { wrapText } from '../../cart/view';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { formatPrice } from '../../i18n/format';
import { OrderLine } from '../order/order-line';

/** An order found by its number and email. It can only be looked at. */
export function TrackedOrderDetails({
  locale,
  order,
  headingRef,
}: {
  locale: Locale;
  order: TrackedOrder;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  const text = getDictionary(locale);
  const price = (fils: number) => formatPrice(fils, locale);

  return (
    <section aria-labelledby="found" className="rounded-[2rem] bg-white p-5">
      <h2 id="found" ref={headingRef} tabIndex={-1} className="text-xl">
        {text.orderNumberLabel}: {/* Always left to right, or the dash would move in Arabic. */}
        <bdi dir="ltr" className="font-bold">
          {order.number}
        </bdi>
      </h2>
      <dl className="mt-3 flex flex-col gap-1">
        <div className="flex flex-wrap gap-x-2">
          <dt>{text.statusLabel}:</dt>
          <dd className="font-bold">{text.orderStatuses[order.status]}</dd>
        </div>
        <div className="flex flex-wrap gap-x-2">
          <dt>{text.paymentLabel}:</dt>
          <dd className="font-bold">{text.paymentStates[order.payment]}</dd>
        </div>
      </dl>
      {order.payable && <p className="mt-3">{text.trackPayHere}</p>}
      <ul className="divide-plum/20 mt-3 divide-y">
        {order.items.map((item, index) => (
          <OrderLine
            // An order's lines never change.
            key={index}
            locale={locale}
            line={{
              name: item.name,
              variantName: item.variantName,
              wrap: item.wrap && wrapText(item.wrap, locale),
              message: null,
              quantity: item.quantity,
              total: price(item.totalFils),
            }}
          />
        ))}
      </ul>
      <p className="border-plum border-t-2 pt-3 text-end text-2xl font-bold">
        {text.boxTotalLabel}: <bdi>{price(order.totalFils)}</bdi>
      </p>
    </section>
  );
}
