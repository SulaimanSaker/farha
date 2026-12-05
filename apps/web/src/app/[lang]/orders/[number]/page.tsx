// No loading.tsx, for the same reason as the shop: it would hide the page without
// JavaScript.
import type { Metadata } from 'next';
import { notFound, unstable_rethrow } from 'next/navigation';
import { getOrder } from '../../../../api/orders';
import { readBoxToken } from '../../../../cart/token';
import { LoadError } from '../../../../components/load-error';
import { OrderDetails } from '../../../../components/order/order-details';
import { hasLocale, type Locale } from '../../../../i18n/config';
import { getDictionary } from '../../../../i18n/dictionaries';

export async function generateMetadata({
  params,
}: PageProps<'/[lang]/orders/[number]'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const text = getDictionary(lang);
  // One visitor's own, so not for search engines.
  return { title: `${text.orderTitle} · ${text.brand}`, robots: { index: false } };
}

/** Only the browser holding the box that made the order may see it. */
async function loadOrder(number: string, locale: Locale) {
  const token = await readBoxToken();
  if (!token) return { failed: false, order: null } as const;
  try {
    return { failed: false, order: await getOrder(number, token, locale) } as const;
  } catch (error) {
    unstable_rethrow(error);
    console.error('The order could not load:', error);
    return { failed: true, order: null } as const;
  }
}

export default async function OrderPage({ params }: PageProps<'/[lang]/orders/[number]'>) {
  const { lang, number } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const { failed, order } = await loadOrder(number, lang);

  if (failed) {
    return (
      <LoadError
        message={text.orderLoadError}
        retry={text.retry}
        href={`/${lang}/orders/${encodeURIComponent(number)}`}
      />
    );
  }
  if (!order) notFound();
  return <OrderDetails locale={lang} order={order} now={Date.now()} />;
}
