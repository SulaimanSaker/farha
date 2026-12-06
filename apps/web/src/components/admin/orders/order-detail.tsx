import Link from 'next/link';
import type { AdminOrder } from '../../../api/admin-orders';
import { wrapText } from '../../../cart/view';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { formatDateTime, formatPrice } from '../../../i18n/format';
import { OrderLine } from '../../order/order-line';
import { NeedsPersonMark, PaymentBadge, StatusBadge } from './badges';
import { OrderActions } from './order-actions';

/** One order, with what can be done to it. `canChange` is false for the demo. */
export function OrderDetail({
  locale,
  order,
  canChange,
}: {
  locale: Locale;
  order: AdminOrder;
  canChange: boolean;
}) {
  const text = getDictionary(locale);
  const price = (fils: number) => formatPrice(fils, locale);
  const { customer } = order;
  const emirate =
    customer.emirate && Object.hasOwn(text.emirates, customer.emirate)
      ? text.emirates[customer.emirate as keyof typeof text.emirates]
      : customer.emirate;
  // Nothing real is here for the demo, or after the 30 days, and the page says which.
  const empty = order.erased ? text.erasedDetails : text.hiddenInDemo;
  const person = (value: string | null) =>
    value === null ? <span className="text-muted">{empty}</span> : <bdi>{value}</bdi>;

  return (
    <>
      <Link
        href={`/${locale}/admin/orders`}
        className="text-grape inline-flex min-h-11 items-center font-bold underline"
      >
        {text.backToOrders}
      </Link>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={order.status} text={text} />
        <PaymentBadge payment={order.payment} text={text} />
        {order.needsPerson && <NeedsPersonMark text={text} />}
      </div>
      {order.needsPerson && (order.payment === 'refunding' || order.payment === 'review') && (
        <p className="bg-coral rounded-2xl px-4 py-3 font-medium">
          {text.attentionNotes[order.payment]}
        </p>
      )}
      <p className="text-muted">
        {text.adminPlaced}: {formatDateTime(order.placedAt, locale)}
      </p>

      <section aria-labelledby="customer" className="rounded-2xl bg-white p-5">
        <h2 id="customer" className="font-display text-2xl font-extrabold">
          {text.customerTitle}
        </h2>
        {order.masked && <p className="text-muted mt-1">{text.demoMasking}</p>}
        <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <Detail label={text.adminSender}>{person(customer.senderName)}</Detail>
          <Detail label={text.adminEmail}>{person(customer.senderEmail)}</Detail>
          <Detail label={text.adminRecipient}>{person(customer.recipientName)}</Detail>
          <Detail label={text.adminEmirate}>
            {emirate ?? <span className="text-muted">{text.erasedDetails}</span>}
          </Detail>
          <Detail label={text.adminAddress}>{person(customer.address)}</Detail>
        </dl>
      </section>

      <section aria-labelledby="gifts" className="rounded-2xl bg-white p-5">
        <h2 id="gifts" className="font-display text-2xl font-extrabold">
          {text.adminGifts}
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

      <OrderActions locale={locale} order={order} canChange={canChange} />
    </>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted text-sm">{label}</dt>
      <dd className="wrap-anywhere">{children}</dd>
    </div>
  );
}
