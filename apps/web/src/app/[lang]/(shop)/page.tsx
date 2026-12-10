// No loading.tsx, for the same reason as the shop: it would hide the page without
// JavaScript.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, unstable_rethrow } from 'next/navigation';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { getProducts, getTags, type ProductSummary, type Tags } from '../../../api/catalog';
import { Farfoor } from '../../../components/farfoor';
import { MoodTiles, OccasionTiles, RecipientCircles } from '../../../components/home/tag-tiles';
import { LinkPending } from '../../../components/link-pending';
import { LoadError } from '../../../components/load-error';
import { ProductCard } from '../../../components/shop/product-card';
import { hasLocale, type Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import type { Dictionary } from '../../../i18n/dictionaries/en';

const NEWEST_SHOWN = 4;

export function generateMetadata(): Metadata {
  return { alternates: { languages: { en: '/en', ar: '/ar' } } };
}

async function loadHome(locale: Locale) {
  try {
    const [tags, newest] = await Promise.all([
      getTags(locale),
      getProducts(new URLSearchParams({ lang: locale, pageSize: String(NEWEST_SHOWN) })),
    ]);
    return { tags, newest: newest.items };
  } catch (error) {
    unstable_rethrow(error);
    console.error('The home page could not load:', error);
    return null;
  }
}

export default async function HomePage({ params }: PageProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  // Rendered for each visit, so that a build needs no running API.
  await connection();
  const text = getDictionary(lang);
  const data = await loadHome(lang);

  return (
    <div className="flex flex-col gap-16">
      <section className="flex flex-col items-center gap-12 md:flex-row">
        <div className="flex flex-1 flex-col items-center gap-6 text-center md:items-start md:text-start">
          <h1 className="font-display text-5xl leading-tight font-extrabold md:text-7xl">
            {text.heroTitle} <span className="text-grape">{text.heroTitleAccent}</span>
          </h1>
          <p className="max-w-lg text-lg leading-relaxed">{text.heroText}</p>
          {data && data.tags.recipient.length > 0 && (
            <RecipientCircles locale={lang} tags={data.tags} label={text.recipientLabel} />
          )}
          <Link
            href={`/${lang}/shop`}
            className="bg-grape inline-flex min-h-14 items-center rounded-full px-8 text-lg font-bold text-white"
          >
            <LinkPending>{text.browseGifts}</LinkPending>
          </Link>
        </div>

        <div className="bg-sunny flex w-full flex-1 flex-col items-center gap-6 rounded-[3rem] p-8">
          <p className="rounded-3xl bg-white px-6 py-4 text-lg font-medium">
            {text.farfoorGreeting}
          </p>
          <Farfoor className="motion-safe:animate-bob h-60 w-60" />
        </div>
      </section>

      {data ? (
        <Catalog locale={lang} text={text} {...data} />
      ) : (
        <LoadError message={text.loadError} retry={text.retry} href={`/${lang}`} />
      )}

      <FarfoorBand locale={lang} text={text} />
    </div>
  );
}

/** The sections that have something to show. */
function Catalog({
  locale,
  text,
  tags,
  newest,
}: {
  locale: Locale;
  text: Dictionary;
  tags: Tags;
  newest: ProductSummary[];
}) {
  return (
    <>
      {tags.occasion.length > 0 && (
        <Section id="occasions" title={text.occasionsTitle}>
          <OccasionTiles locale={locale} tags={tags} />
        </Section>
      )}
      {newest.length > 0 ? (
        <Section id="newest" title={text.newestTitle}>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {newest.map((product) => (
              <ProductCard
                key={product.slug}
                product={product}
                locale={locale}
                text={text}
                heading="h3"
              />
            ))}
          </ul>
        </Section>
      ) : (
        <p className="text-center text-lg">{text.noGifts}</p>
      )}
      {tags.mood.length > 0 && (
        <Section id="moods" title={text.moodsTitle}>
          <MoodTiles locale={locale} tags={tags} text={text} />
        </Section>
      )}
    </>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-6">
      <h2 id={id} className="font-display text-3xl font-extrabold md:text-4xl">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The way to Farfoor, which needs nothing from the catalog. */
function FarfoorBand({ locale, text }: { locale: Locale; text: Dictionary }) {
  return (
    <section
      aria-labelledby="farfoor"
      className="bg-sunny flex flex-col items-start gap-6 rounded-[3rem] p-8 md:flex-row md:items-center md:p-12"
    >
      <div className="flex flex-1 flex-col gap-3">
        <h2 id="farfoor" className="font-display text-3xl font-extrabold md:text-4xl">
          {text.farfoorBandTitle}
        </h2>
        <p className="text-lg leading-relaxed">{text.farfoorBandText}</p>
      </div>
      <Link
        href={`/${locale}/farfoor`}
        className="bg-plum text-cream inline-flex min-h-14 items-center rounded-full px-8 text-lg font-bold"
      >
        <LinkPending>{text.farfoorBandLink}</LinkPending>
      </Link>
    </section>
  );
}
