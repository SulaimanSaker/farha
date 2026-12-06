// No loading.tsx, for the same reason as the shop: it would hide the page without
// JavaScript.
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadBox, loadLastOrder } from '../../../../cart/load';
import { toBoxView } from '../../../../cart/view';
import { GiftBox } from '../../../../components/cart/gift-box';
import { LoadError } from '../../../../components/load-error';
import { hasLocale } from '../../../../i18n/config';
import { getDictionary } from '../../../../i18n/dictionaries';

export async function generateMetadata({
  params,
}: PageProps<'/[lang]/gift-box'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const text = getDictionary(lang);
  // Each visitor's own, so not for search engines.
  return { title: `${text.giftBox} · ${text.brand}`, robots: { index: false } };
}

export default async function GiftBoxPage({ params }: PageProps<'/[lang]/gift-box'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const cart = await loadBox(lang);

  if (!cart) {
    return <LoadError message={text.boxLoadError} retry={text.retry} href={`/${lang}/gift-box`} />;
  }
  const lastOrder = cart.items.length === 0 ? await loadLastOrder() : null;
  return <GiftBox locale={lang} box={toBoxView(cart, lang)} lastOrder={lastOrder} />;
}
