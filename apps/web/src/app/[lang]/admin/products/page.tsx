import { notFound } from 'next/navigation';
import { pageTitle } from '../../../../admin/page-title';
import { loadForStaff } from '../../../../admin/load';
import { parseProductsQuery } from '../../../../admin/products-query';
import { requireStaff } from '../../../../admin/session';
import { getAdminProducts } from '../../../../api/admin-products';
import { AdminShell } from '../../../../components/admin/admin-shell';
import { ProductList } from '../../../../components/admin/products/product-list';
import { LoadError } from '../../../../components/load-error';
import { hasLocale } from '../../../../i18n/config';
import { getDictionary } from '../../../../i18n/dictionaries';

export async function generateMetadata({ params }: PageProps<'/[lang]/admin/products'>) {
  const { lang } = await params;
  return pageTitle(lang, (text) => text.adminProducts);
}

export default async function AdminProductsPage({
  params,
  searchParams,
}: PageProps<'/[lang]/admin/products'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const query = parseProductsQuery(await searchParams);
  const staff = await requireStaff(lang);
  const answer =
    staff && (await loadForStaff(lang, (token) => getAdminProducts(token, query, lang)));

  if (!staff || answer?.kind !== 'ok') {
    return (
      <main className="grow px-6">
        <LoadError
          message={text.adminLoadError}
          retry={text.retry}
          href={`/${lang}/admin/products`}
        />
      </main>
    );
  }

  return (
    <AdminShell locale={lang} current="products" title={text.adminProducts} staff={staff}>
      <ProductList
        locale={lang}
        list={answer.value}
        query={query}
        canChange={staff.role === 'ADMIN'}
      />
    </AdminShell>
  );
}
