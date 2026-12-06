// No loading.tsx, for the same reason as the shop: it would hide the page without
// JavaScript.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadBox, loadLastOrder } from '../../../../cart/load';
import { toBoxView } from '../../../../cart/view';
import { CheckoutForm } from '../../../../components/checkout/checkout-form';
import { LoadError } from '../../../../components/load-error';
import { hasLocale } from '../../../../i18n/config';
import { getDictionary } from '../../../../i18n/dictionaries';

export async function generateMetadata({
  params,
}: PageProps<'/[lang]/checkout'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const text = getDictionary(lang);
  return { title: `${text.checkoutTitle} · ${text.brand}`, robots: { index: false } };
}

export default async function CheckoutPage({ params }: PageProps<'/[lang]/checkout'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const cart = await loadBox(lang);
  const lastOrder = cart?.items.length === 0 ? await loadLastOrder() : null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <h1 className="font-display text-4xl font-extrabold md:text-5xl">{text.checkoutTitle}</h1>
      {cart ? (
        <CheckoutForm locale={lang} box={toBoxView(cart, lang)} lastOrder={lastOrder} />
      ) : (
        <LoadError message={text.boxLoadError} retry={text.retry} href={`/${lang}/checkout`} />
      )}
    </div>
  );
}
