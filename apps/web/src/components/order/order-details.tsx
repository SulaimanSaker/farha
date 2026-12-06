import Link from 'next/link';
import type { OrderView } from '../../api/orders';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { formatNumber, formatPrice, formatTime } from '../../i18n/format';
import { wrapText } from '../../cart/view';
import { TRACKING_DAYS } from '../../tracking/state';
import { MAIN_BUTTON } from '../cart/styles';
import { LinkPending } from '../link-pending';
import { OrderLine } from './order-line';
import { Payment, type Returned } from './payment';

/** What the shopper sees after ordering, and later while the browser keeps the box. */
export function OrderDetails({
  locale,
  order,
  now,
  returned,
  unchecked,
}: {
  locale: Locale;
  order: OrderView;
  now: number;
  returned?: Returned;
  unchecked?: boolean;
}) {
  const text = getDictionary(locale);
  const price = (fils: number) => formatPrice(fils, locale);
  const unpaid = order.status === 'placed' && order.paymentStatus === 'unpaid';
  const held = unpaid && Date.parse(order.holdExpiresAt) > now;

  const cancelled = order.status === 'cancelled';
  const ranOut = order.paymentStatus === 'unpaid' && Date.parse(order.holdExpiresAt) <= now;
  // What happened to the money, when something did.
  // A refund comes first: the order of a payment still to be refunded counts as paid too.
  const money =
    (order.paymentStatus === 'refunded' && text.refunded) ||
    (order.payment === 'refunding' && text.refunding) ||
    (order.paymentStatus === 'paid' && text.paid) ||
    (order.payment === 'review' && text.paymentReview);
  const progress =
    order.status === 'packed' || order.status === 'shipped' || order.status === 'delivered'
      ? text.orderProgress[order.status]
      : null;
  // A cancelled order says why, when the reason was its hold running out.
  const waiting = held
    ? text.heldUntil.replace('{time}', formatTime(order.holdExpiresAt, locale))
    : [(unpaid || cancelled) && ranOut && text.holdEnded, cancelled && text.orderCancelled]
        .filter(Boolean)
        .join(' ');
  const state = money || waiting;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="font-display text-4xl font-extrabold md:text-5xl">{text.orderTitle}</h1>
      <p className="text-xl">
        {text.orderNumberLabel}: {/* Always left to right, or the dash would move in Arabic. */}
        <bdi dir="ltr" className="font-bold">
          {order.number}
        </bdi>
      </p>
      {state && (
        <p
          role="status"
          className={`${money === text.paid ? 'bg-mint' : 'bg-sunny'} rounded-2xl px-4 py-3 font-medium`}
        >
          {state}
        </p>
      )}
      {progress && (
        <p role="status" className="bg-mint rounded-2xl px-4 py-3 font-medium">
          {progress}
        </p>
      )}
      <Payment locale={locale} order={order} returned={returned} unchecked={unchecked} />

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

      <p>{text.orderKeep.replace('{days}', formatNumber(TRACKING_DAYS, locale))}</p>
      <p>
        <Link href={`/${locale}/shop`} className={MAIN_BUTTON}>
          <LinkPending>{text.browseGifts}</LinkPending>
        </Link>
      </p>
    </div>
  );
}
