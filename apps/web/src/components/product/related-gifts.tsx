import { getProducts, type ProductDetail, type ProductSummary } from '../../api/catalog';
import type { Locale } from '../../i18n/config';
import type { Dictionary } from '../../i18n/dictionaries/en';
import { ProductCard } from '../shop/product-card';

const SHOWN = 4;

/** Other gifts for the same mood. The page is complete without them, so failure is quiet. */
export async function findRelated(
  product: ProductDetail,
  locale: Locale,
): Promise<ProductSummary[]> {
  const params = new URLSearchParams({ lang: locale, pageSize: String(SHOWN + 1) });
  for (const tag of product.tags) {
    if (tag.type === 'mood') params.append('mood', tag.slug);
  }
  if (!params.has('mood')) return [];

  try {
    const { items } = await getProducts(params);
    return items.filter((item) => item.slug !== product.slug).slice(0, SHOWN);
  } catch (error) {
    console.error('Related gifts could not load:', error);
    return [];
  }
}

export async function RelatedGifts({
  product,
  locale,
  text,
}: {
  product: ProductDetail;
  locale: Locale;
  text: Dictionary;
}) {
  const related = await findRelated(product, locale);
  if (related.length === 0) return null;

  return (
    <section aria-labelledby="related" className="flex flex-col gap-5">
      <h2 id="related" className="font-display text-3xl font-extrabold">
        {text.relatedTitle}
      </h2>
      <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {related.map((item) => (
          <ProductCard key={item.slug} product={item} locale={locale} text={text} heading="h3" />
        ))}
      </ul>
    </section>
  );
}
