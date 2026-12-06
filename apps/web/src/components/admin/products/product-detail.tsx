import Link from 'next/link';
import type { AdminProduct } from '../../../api/admin-products';
import type { Tags } from '../../../api/catalog';
import { MAX_VARIANTS } from '../../../admin/products-limits';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { formatNumber, formatPrice } from '../../../i18n/format';
import { LinkPending } from '../../link-pending';
import { AddVariantForm } from './add-variant-form';
import { StockMarkBadge, VisibilityBadge } from './badges';
import { DetailsForm } from './details-form';
import { VariantCard } from './variant-card';
import { VisibilityForm } from './visibility-form';

const SECTION = 'flex flex-col gap-4 rounded-2xl bg-white p-5';
const HEADING = 'font-display text-2xl font-extrabold';

/**
 * One product, with the forms to change it. `DEMO` gets the same facts as text, and a note
 * instead of the forms: the API refuses its changes anyway.
 */
export function ProductDetail({
  locale,
  product,
  tags,
  canChange,
  added,
}: {
  locale: Locale;
  product: AdminProduct;
  tags: Tags;
  canChange: boolean;
  /** The person has just added this product. */
  added: boolean;
}) {
  const text = getDictionary(locale);

  return (
    <>
      <p>
        <Link
          href={`/${locale}/admin/products`}
          prefetch={false}
          className="inline-flex min-h-11 items-center underline"
        >
          <LinkPending>{text.backToProducts}</LinkPending>
        </Link>
      </p>
      {added && (
        <p role="status" className="bg-mint rounded-2xl px-4 py-3 font-medium">
          {text.productAdded}
        </p>
      )}

      <section aria-labelledby="visibility" className={SECTION}>
        <h2 id="visibility" className={HEADING}>
          {text.productVisibility[product.visible ? 'shown' : 'hidden']}
        </h2>
        <div className="flex flex-wrap gap-2">
          <VisibilityBadge visible={product.visible} text={text} />
          <StockMarkBadge mark={product.stock} text={text} />
        </div>
        {canChange ? (
          <VisibilityForm locale={locale} product={product} />
        ) : (
          <p className="text-muted">{text.demoProductsNote}</p>
        )}
      </section>

      <section aria-labelledby="details" className={SECTION}>
        <h2 id="details" className={HEADING}>
          {text.productDetailsTitle}
        </h2>
        {canChange ? (
          <DetailsForm locale={locale} product={product} tags={tags} />
        ) : (
          <Facts locale={locale} product={product} />
        )}
      </section>

      <section aria-labelledby="variants" className="flex flex-col gap-4">
        <h2 id="variants" className={HEADING}>
          {text.variantsTitle}
        </h2>
        <ul className="flex flex-col gap-4">
          {product.variants.map((variant) =>
            canChange ? (
              <VariantCard
                key={variant.sku}
                locale={locale}
                slug={product.slug}
                variant={variant}
              />
            ) : (
              <li key={variant.sku} className="flex flex-col gap-1 rounded-2xl bg-white p-5">
                <p className="font-bold">
                  <bdi dir="ltr">{variant.sku}</bdi>
                </p>
                <p>
                  <bdi>{locale === 'ar' ? variant.nameAr : variant.nameEn}</bdi>
                </p>
                <p>{text.stockNow.replace('{stock}', formatNumber(variant.stock, locale))}</p>
              </li>
            ),
          )}
        </ul>
      </section>

      {canChange && product.variants.length < MAX_VARIANTS && (
        <section aria-labelledby="add-variant" className={SECTION}>
          <h2 id="add-variant" className={HEADING}>
            {text.addVariantTitle}
          </h2>
          <AddVariantForm locale={locale} slug={product.slug} count={product.variants.length} />
        </section>
      )}
    </>
  );
}

/** The details as text, for who may not change them. */
function Facts({ locale, product }: { locale: Locale; product: AdminProduct }) {
  const text = getDictionary(locale);
  const rows: [string, string, 'ltr' | 'rtl'][] = [
    [text.productNameEn, product.nameEn, 'ltr'],
    [text.productNameAr, product.nameAr, 'rtl'],
    [text.productDescriptionEn, product.descriptionEn, 'ltr'],
    [text.productDescriptionAr, product.descriptionAr, 'rtl'],
  ];
  return (
    <dl className="flex flex-col gap-3">
      {rows.map(([label, value, dir]) => (
        <div key={label}>
          <dt className="text-muted text-sm">{label}</dt>
          <dd dir={dir} className="wrap-anywhere">
            {value}
          </dd>
        </div>
      ))}
      <div>
        <dt className="text-muted text-sm">{text.productPrice}</dt>
        <dd>
          <bdi>{formatPrice(product.priceFils, locale)}</bdi>
        </dd>
      </div>
    </dl>
  );
}
