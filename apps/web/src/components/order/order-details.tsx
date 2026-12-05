import Link from 'next/link';
import type { Order } from '../../api/orders';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { formatPrice, formatTime } from '../../i18n/format';
import { wrapText } from '../../cart/view';
import { MAIN_BUTTON } from '../cart/styles';
import { LinkPending } from '../link-pending';
import { OrderLine } from './order-line';

/** What the shopper sees after ordering, and later while the browser keeps the box. */
export function OrderDetails({
  locale,
  order,
  now,
}: {
  locale: Locale;
  order: Order;
  now: number;
}) {
  const text = getDictionary(locale);
  const price = (fils: number) => formatPrice(fils, locale);
  const unpaid = order.status === 'placed' && order.paymentStatus === 'unpaid';
  const held = unpaid && Date.parse(order.holdExpiresAt) > now;

  const cancelled = order.status === 'cancelled';
  const ranOut = order.paymentStatus === 'unpaid' && Date.parse(order.holdExpiresAt) <= now;
  // A cancelled order says why, when the reason was its hold running out.
  const state = held
    ? text.heldUntil.replace('{time}', formatTime(order.holdExpiresAt, locale))
    : [(unpaid || cancelled) && ranOut && text.holdEnded, cancelled && text.orderCancelled]
        .filter(Boolean)
        .join(' ');

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="font-display text-4xl font-extrabold md:text-5xl">{text.orderTitle}</h1>
      <p className="text-xl">
        {text.orderNumberLabel}: {/* Always left to right, or the dash would move in Arabic. */}
        <bdi dir="ltr" className="font-bold">
          {order.number}
        </bdi>
      </p>
      {state && <p className="bg-sunny rounded-2xl px-4 py-3 font-medium">{state}</p>}
      {held && <p>{text.paymentSoon}</p>}

      <section aria-labelledby="summary" className="rounded-[2rem] bg-white p-5">
        <h2 id="summary" className="font-display text-2xl font-extrabold">
          {text.summaryTitle}
        </h2>
        <ul className="divide-plum/20 divide-y">
          {order.items.map((item, index) => (
            <OrderLine
              // An order's lines never change.
              key={index}
              locale={locale}
              line={{
                name: item.name,
                variantName: item.variantName,
                wrap: item.wrap && wrapText(item.wrap, locale),
                message: item.message,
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

      <p>{text.orderKeep}</p>
      <p>
        <Link href={`/${locale}/shop`} className={MAIN_BUTTON}>
          <LinkPending>{text.browseGifts}</LinkPending>
        </Link>
      </p>
    </div>
  );
}
