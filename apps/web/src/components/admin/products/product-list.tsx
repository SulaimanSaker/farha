import Image from 'next/image';
import Link from 'next/link';
import type { AdminProductList, ProductsQuery } from '../../../api/admin-products';
import { PRODUCT_FILTERS, productsHref } from '../../../admin/products-query';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { formatCount, formatNumber, formatPrice } from '../../../i18n/format';
import { MAIN_BUTTON } from '../../cart/styles';
import { TextInput } from '../../checkout/field';
import { LinkPending } from '../../link-pending';
import { PicturePlaceholder } from '../../shop/picture-placeholder';
import { StockMarkBadge, VisibilityBadge } from './badges';

const CHIP = 'inline-flex min-h-11 items-center rounded-full border-2 px-4 font-medium';
const BUTTON =
  'border-plum hover:bg-sunny inline-flex min-h-11 items-center rounded-full border-2 px-5 font-bold';

/** The products of one page, with the filter and the search that chose them. */
export function ProductList({
  locale,
  list,
  query,
  canChange,
}: {
  locale: Locale;
  list: AdminProductList;
  query: ProductsQuery;
  canChange: boolean;
}) {
  const text = getDictionary(locale);
  const pages = Math.max(1, Math.ceil(list.total / list.pageSize));
  const filters = [undefined, ...PRODUCT_FILTERS];
  const filterName = {
    shown: text.productsFilterShown,
    hidden: text.productsFilterHidden,
  } as const;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label={text.productsFilterLabel} className="flex flex-wrap gap-2">
          {filters.map((filter) => {
            const current = filter === query.status;
            return (
              <Link
                key={filter ?? 'all'}
                href={productsHref(locale, { status: filter, search: query.search })}
                prefetch={false}
                aria-current={current ? 'page' : undefined}
                className={`${CHIP} ${current ? 'border-plum bg-plum text-cream' : 'border-plum bg-white'}`}
              >
                <LinkPending>{filter ? filterName[filter] : text.productsFilterAll}</LinkPending>
              </Link>
            );
          })}
        </nav>
        {canChange && (
          <Link href={`/${locale}/admin/products/new`} prefetch={false} className={MAIN_BUTTON}>
            <LinkPending>{text.addProductLink}</LinkPending>
          </Link>
        )}
      </div>

      {/* A form that reads, so it works without JavaScript, and the address keeps the search. */}
      <form
        action={`/${locale}/admin/products`}
        method="get"
        role="search"
        className="flex flex-wrap items-end gap-3"
      >
        {query.status && <input type="hidden" name="status" value={query.status} />}
        <div className="flex flex-col gap-1">
          <label htmlFor="search" className="font-bold">
            {text.productsSearchLabel}
          </label>
          <TextInput
            id="search"
            name="search"
            type="search"
            required={false}
            maxLength={80}
            defaultValue={query.search}
          />
        </div>
        <button type="submit" className={MAIN_BUTTON}>
          {text.productsSearchButton}
        </button>
      </form>

      <p role="status">{formatCount(text.productsCount, list.total, locale)}</p>

      {list.items.length === 0 ? (
        <p className="rounded-2xl bg-white p-6">
          {list.total > 0
            ? text.productsPageEmpty
            : query.status || query.search
              ? text.productsNoMatch
              : text.productsEmpty}
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {list.items.map((product) => (
            <li key={product.slug} className="flex gap-4 rounded-2xl bg-white p-4">
              {product.image ? (
                <Image
                  src={product.image.path}
                  alt=""
                  width={96}
                  height={96}
                  // Our illustrations are small SVG files, which need no resizing.
                  unoptimized
                  className="size-20 shrink-0 rounded-xl sm:size-24"
                />
              ) : (
                <PicturePlaceholder
                  name={product.name}
                  className="size-20 shrink-0 rounded-xl text-3xl sm:size-24"
                />
              )}
              <div className="flex min-w-0 grow flex-col gap-2">
                <Link
                  href={`/${locale}/admin/products/${product.slug}`}
                  prefetch={false}
                  className="text-grape inline-flex min-h-11 items-center text-lg font-bold wrap-anywhere underline"
                >
                  <LinkPending>
                    <bdi>{product.name}</bdi>
                  </LinkPending>
                </Link>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="font-bold">
                    <bdi>{formatPrice(product.priceFils, locale)}</bdi>
                  </span>
                  <span className="text-muted">
                    {formatCount(text.variantsCount, product.variantCount, locale)}
                  </span>
                  <VisibilityBadge visible={product.visible} text={text} />
                  <StockMarkBadge mark={product.stock} text={text} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {pages > 1 && (
        <nav aria-label={text.paginationLabel} className="grid grid-cols-3 items-center gap-2">
          <div className="justify-self-start">
            {query.page > 1 && (
              <Link
                href={productsHref(locale, { ...query, page: query.page - 1 })}
                prefetch={false}
                className={BUTTON}
              >
                <LinkPending>{text.previousPage}</LinkPending>
              </Link>
            )}
          </div>
          <p className="text-center">
            {text.pageOf
              .replace('{page}', formatNumber(list.page, locale))
              .replace('{pages}', formatNumber(pages, locale))}
          </p>
          <div className="justify-self-end">
            {query.page < pages && (
              <Link
                href={productsHref(locale, { ...query, page: query.page + 1 })}
                prefetch={false}
                className={BUTTON}
              >
                <LinkPending>{text.nextPage}</LinkPending>
              </Link>
            )}
          </div>
        </nav>
      )}
    </>
  );
}
