// There is no loading.tsx here on purpose: streamed content stays hidden without
// JavaScript. The links and the button show that they are working instead.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect, unstable_rethrow } from 'next/navigation';
import { getProducts, getTags, type ProductList, type Tags } from '../../../api/catalog';
import { LinkPending } from '../../../components/link-pending';
import { FilterChips } from '../../../components/shop/filter-chips';
import { FiltersArea } from '../../../components/shop/filters-area';
import { Pagination } from '../../../components/shop/pagination';
import { ProductCard } from '../../../components/shop/product-card';
import { ResultCount } from '../../../components/shop/result-count';
import { SearchForm } from '../../../components/shop/search-form';
import { hasLocale, type Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import type { Dictionary } from '../../../i18n/dictionaries/en';
import { formatCount } from '../../../i18n/format';
import {
  hasFilters,
  hasNoise,
  parseShopQuery,
  type ShopQuery,
  shopHref,
  toApiParams,
  toSearchParams,
} from '../../../shop/query';

const BUTTON = 'bg-grape inline-flex min-h-11 items-center rounded-full px-8 font-bold text-white';

export async function generateMetadata({ params }: PageProps<'/[lang]/shop'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const text = getDictionary(lang);
  return {
    title: `${text.shopTitle} · ${text.brand}`,
    description: text.shopDescription,
    alternates: { languages: { en: '/en/shop', ar: '/ar/shop' } },
  };
}

export default async function ShopPage({ params, searchParams }: PageProps<'/[lang]/shop'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const raw = await searchParams;
  const query = parseShopQuery(raw);
  if (hasNoise(raw)) redirect(shopHref(lang, query));

  const text = getDictionary(lang);
  const data = await loadShop(lang, query);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-4xl font-extrabold md:text-5xl">{text.shopTitle}</h1>
      {data ? (
        <Shop locale={lang} query={query} text={text} {...data} />
      ) : (
        <div role="alert" className="py-16 text-center">
          <p className="mb-6 text-lg">{text.loadError}</p>
          {/* A full reload, so that the API really is asked again. */}
          <a href={shopHref(lang, query)} className={BUTTON}>
            {text.retry}
          </a>
        </div>
      )}
    </div>
  );
}

async function loadShop(locale: Locale, query: ShopQuery) {
  try {
    const [products, tags] = await Promise.all([
      getProducts(toApiParams(query, locale)),
      getTags(locale),
    ]);
    return { products, tags };
  } catch (error) {
    // Lets through the errors Next.js itself uses to control rendering.
    unstable_rethrow(error);
    console.error('The shop could not load:', error);
    return null;
  }
}

function Shop({
  locale,
  query,
  text,
  products,
  tags,
}: {
  locale: Locale;
  query: ShopQuery;
  text: Dictionary;
  products: ProductList;
  tags: Tags;
}) {
  const { items, total, pageSize } = products;
  const pages = Math.ceil(total / pageSize);

  return (
    <>
      <FiltersArea label={text.filtersLabel}>
        <SearchForm locale={locale} query={query} text={text} />
        <FilterChips locale={locale} query={query} tags={tags} text={text} />
      </FiltersArea>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <ResultCount
          text={formatCount(text.giftCount, total, locale)}
          address={toSearchParams(query).toString()}
        />
        {hasFilters(query) && (
          <Link href={shopHref(locale)} className="inline-flex min-h-11 items-center underline">
            <LinkPending>{text.clearFilters}</LinkPending>
          </Link>
        )}
      </div>

      {items.length > 0 ? (
        <>
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {items.map((product) => (
              <ProductCard key={product.slug} product={product} locale={locale} text={text} />
            ))}
          </ul>
          {pages > 1 && <Pagination locale={locale} query={query} pages={pages} text={text} />}
        </>
      ) : (
        <div className="py-16 text-center">
          <p className="mb-6 text-lg">{total === 0 ? text.noResults : text.pageEmpty}</p>
          {total > 0 && (
            <Link href={shopHref(locale, { ...query, page: 1 })} className={BUTTON}>
              <LinkPending>{text.firstPage}</LinkPending>
            </Link>
          )}
        </div>
      )}
    </>
  );
}
