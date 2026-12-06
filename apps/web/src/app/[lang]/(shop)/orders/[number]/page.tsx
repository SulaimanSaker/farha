// No loading.tsx, for the same reason as the shop: it would hide the page without
// JavaScript.
import type { Metadata } from 'next';
import { notFound, unstable_rethrow } from 'next/navigation';
import { checkPayment, getOrder } from '../../../../../api/orders';
import { currentVisitor } from '../../../../../cart/form-request';
import { readBoxToken } from '../../../../../cart/token';
import { LoadError } from '../../../../../components/load-error';
import { OrderDetails } from '../../../../../components/order/order-details';
import type { Returned } from '../../../../../components/order/payment';
import { hasLocale, type Locale } from '../../../../../i18n/config';
import { getDictionary } from '../../../../../i18n/dictionaries';

export async function generateMetadata({
  params,
}: PageProps<'/[lang]/orders/[number]'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const text = getDictionary(lang);
  // One visitor's own, so not for search engines.
  return { title: `${text.orderTitle} · ${text.brand}`, robots: { index: false } };
}

/**
 * Only the browser holding the box that made the order may see it. A shopper back from
 * Stripe has the payment asked about first, in case Stripe's own message is late.
 */
async function loadOrder(number: string, locale: Locale, returned?: Returned) {
  const token = await readBoxToken();
  if (!token) return { failed: false, order: null } as const;
  try {
    const asked = returned
      ? await checkPayment(number, token, locale, await currentVisitor())
      : null;
    const order = asked ?? (await getOrder(number, token, locale));
    return { failed: false, order, unchecked: Boolean(returned) && !asked } as const;
  } catch (error) {
    unstable_rethrow(error);
    console.error('The order could not load:', error);
    return { failed: true, order: null } as const;
  }
}

// Stripe's two ways back, as the API writes them into the page's address.
const returnedFrom = (value: unknown): Returned | undefined =>
  value === 'return' || value === 'cancelled' ? value : undefined;

export default async function OrderPage({
  params,
  searchParams,
}: PageProps<'/[lang]/orders/[number]'>) {
  const { lang, number } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const returned = returnedFrom((await searchParams)['payment']);
  const { failed, order, unchecked } = await loadOrder(number, lang, returned);

  if (failed) {
    return (
      <LoadError
        message={text.orderLoadError}
        retry={text.retry}
        href={`/${lang}/orders/${encodeURIComponent(number)}${returned ? `?payment=${returned}` : ''}`}
      />
    );
  }
  if (!order) notFound();
  return (
    <OrderDetails
      locale={lang}
      order={order}
      now={Date.now()}
      returned={returned}
      unchecked={unchecked}
    />
  );
}
