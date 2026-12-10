// No loading.tsx, for the same reason as the shop: it would hide the page without
// JavaScript.
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound, unstable_rethrow } from 'next/navigation';
import { cache } from 'react';
import { getGiftWraps, getProduct, type ProductDetail } from '../../../../../api/catalog';
import { AddToBox, type WrapOption } from '../../../../../components/cart/add-to-box';
import { LinkPending } from '../../../../../components/link-pending';
import { LoadError } from '../../../../../components/load-error';
import { AvailabilityStatus } from '../../../../../components/product/availability-status';
import { RelatedGifts } from '../../../../../components/product/related-gifts';
import { PicturePlaceholder } from '../../../../../components/shop/picture-placeholder';
import { VariantPicker } from '../../../../../components/product/variant-picker';
import { hasLocale, type Locale } from '../../../../../i18n/config';
import { getDictionary } from '../../../../../i18n/dictionaries';
import type { Dictionary } from '../../../../../i18n/dictionaries/en';
import { formatPrice } from '../../../../../i18n/format';
import { chosenVariant, pictureOf, productHref } from '../../../../../product/variants';

/** The gift can be added without a wrap, so a failure here is not the page's. */
async function loadWraps(locale: Locale): Promise<WrapOption[] | null> {
  try {
    const wraps = await getGiftWraps(locale);
    return wraps.map(({ slug, name, priceFils }) => ({
      slug,
      name,
      price: formatPrice(priceFils, locale),
    }));
  } catch (error) {
    unstable_rethrow(error);
    console.error('The gift wraps could not load:', error);
    return null;
  }
}

/** The gift's own people and occasions, for Farfoor's card message. */
const cardTagsOf = ({ tags }: ProductDetail) => ({
  recipients: tags.filter((tag) => tag.type === 'recipient'),
  occasions: tags.filter((tag) => tag.type === 'occasion'),
});

/** Asked once per request, for both the page and its title. */
const loadProduct = cache(async (slug: string, locale: Locale) => {
  try {
    return { failed: false, product: await getProduct(slug, locale) } as const;
  } catch (error) {
    unstable_rethrow(error);
    console.error('The product could not load:', error);
    return { failed: true, product: null } as const;
  }
});

export async function generateMetadata({
  params,
}: PageProps<'/[lang]/products/[slug]'>): Promise<Metadata> {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) return {};
  const { product } = await loadProduct(slug, lang);
  if (!product) return {};
  return {
    title: `${product.name} · ${getDictionary(lang).brand}`,
    description: product.description,
    alternates: { languages: { en: productHref('en', slug), ar: productHref('ar', slug) } },
  };
}

export default async function ProductPage({
  params,
  searchParams,
}: PageProps<'/[lang]/products/[slug]'>) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();
  const { variant: wanted } = await searchParams;
  const text = getDictionary(lang);
  const { failed, product } = await loadProduct(slug, lang);

  if (failed) {
    // The retry keeps the variant that was asked for.
    const href = productHref(lang, slug, typeof wanted === 'string' ? wanted : undefined);
    return <LoadError message={text.productLoadError} retry={text.retry} href={href} />;
  }
  if (!product) notFound();
  const wraps = await loadWraps(lang);

  return (
    <div className="flex flex-col gap-12">
      <nav aria-label={text.breadcrumbLabel}>
        <ol className="flex flex-wrap items-center gap-2">
          <li>
            <Link href={`/${lang}/shop`} className="inline-flex min-h-11 items-center underline">
              <LinkPending>{text.shopTitle}</LinkPending>
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page">{product.name}</li>
        </ol>
      </nav>
      <Details locale={lang} product={product} wanted={wanted} wraps={wraps} text={text} />
      <RelatedGifts product={product} locale={lang} text={text} />
    </div>
  );
}

function Details({
  locale,
  product,
  wanted,
  wraps,
  text,
}: {
  locale: Locale;
  product: ProductDetail;
  wanted: string | string[] | undefined;
  wraps: WrapOption[] | null;
  text: Dictionary;
}) {
  const variant = chosenVariant(product.variants, wanted);
  const picture = pictureOf(product.images, variant?.sku);
  // A single variant is no choice: nothing to pick, and no name to say.
  const choice = product.variants.length > 1 ? variant : undefined;

  return (
    <div className="-mt-8 grid items-start gap-8 md:grid-cols-2">
      {picture ? (
        <Image
          src={picture.path}
          alt={picture.alt}
          width={600}
          height={600}
          unoptimized
          loading="eager"
          className="mx-auto aspect-square w-full max-w-xl rounded-[3rem]"
        />
      ) : (
        <PicturePlaceholder
          name={product.name}
          className="mx-auto aspect-square w-full max-w-xl rounded-[3rem] text-9xl"
        />
      )}
      <div className="flex flex-col gap-5">
        <h1 className="font-display text-4xl leading-tight font-extrabold md:text-5xl">
          {product.name}
        </h1>
        <p className="text-3xl font-bold">{formatPrice(product.priceFils, locale)}</p>
        <AvailabilityStatus variant={variant} name={choice?.name} text={text} />
        <p className="text-lg leading-relaxed">{product.description}</p>
        {choice && (
          <VariantPicker
            locale={locale}
            slug={product.slug}
            variants={product.variants}
            chosen={choice}
            text={text}
          />
        )}
        {variant && (
          // Kept while variants change, so that a typed message is not lost.
          <AddToBox
            key={product.slug}
            locale={locale}
            product={product.slug}
            sku={variant.sku}
            inStock={variant.inStock}
            wraps={wraps}
            cardTags={cardTagsOf(product)}
          />
        )}
      </div>
    </div>
  );
}
