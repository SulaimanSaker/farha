import { notFound } from 'next/navigation';
import { cache } from 'react';
import { pageTitle } from '../../../../../admin/page-title';
import { loadForStaff } from '../../../../../admin/load';
import { requireStaff } from '../../../../../admin/session';
import { getAdminProduct } from '../../../../../api/admin-products';
import { getTags } from '../../../../../api/catalog';
import { AdminShell } from '../../../../../components/admin/admin-shell';
import { ProductDetail } from '../../../../../components/admin/products/product-detail';
import { LoadError } from '../../../../../components/load-error';
import { hasLocale, type Locale } from '../../../../../i18n/config';
import { getDictionary } from '../../../../../i18n/dictionaries';

/** Asked once per request, for both the page and its title. */
const loadProduct = cache((lang: Locale, slug: string) =>
  loadForStaff(lang, (token) => getAdminProduct(token, slug, lang)),
);

export async function generateMetadata({ params }: PageProps<'/[lang]/admin/products/[slug]'>) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) return {};
  const answer = await loadProduct(lang, slug);
  return pageTitle(lang, (text) => {
    if (!answer) return text.adminProducts;
    if (answer.kind !== 'ok') return text.productNotFoundTitle;
    return lang === 'ar' ? answer.value.nameAr : answer.value.nameEn;
  });
}

export default async function AdminProductPage({
  params,
  searchParams,
}: PageProps<'/[lang]/admin/products/[slug]'>) {
  const { lang, slug } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const added = (await searchParams)['added'] === '1';
  const staff = await requireStaff(lang);
  const answer = staff && (await loadProduct(lang, slug));
  const tags = await getTags(lang).catch((error: unknown) => {
    console.error('The API could not be asked for the tags:', error);
    return null;
  });

  if (!staff || answer === null || !tags) {
    return (
      <main className="grow px-6">
        <LoadError
          message={text.adminLoadError}
          retry={text.retry}
          href={`/${lang}/admin/products/${encodeURIComponent(slug)}`}
        />
      </main>
    );
  }
  if (answer.kind !== 'ok') {
    return (
      <AdminShell locale={lang} current="products" title={text.productNotFoundTitle} staff={staff}>
        <p className="rounded-2xl bg-white p-6">{text.productNotFoundText}</p>
      </AdminShell>
    );
  }

  const product = answer.value;
  return (
    <AdminShell
      locale={lang}
      current="products"
      title={<bdi>{lang === 'ar' ? product.nameAr : product.nameEn}</bdi>}
      staff={staff}
    >
      <ProductDetail
        locale={lang}
        product={product}
        tags={tags}
        canChange={staff.role === 'ADMIN'}
        added={added}
      />
    </AdminShell>
  );
}
