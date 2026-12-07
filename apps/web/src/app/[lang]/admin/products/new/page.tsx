import { notFound } from 'next/navigation';
import { pageTitle } from '../../../../../admin/page-title';
import { requireStaff } from '../../../../../admin/session';
import { AdminShell } from '../../../../../components/admin/admin-shell';
import { CreateProductForm } from '../../../../../components/admin/products/create-product-form';
import { LoadError } from '../../../../../components/load-error';
import { getTags } from '../../../../../api/catalog';
import { hasLocale } from '../../../../../i18n/config';
import { getDictionary } from '../../../../../i18n/dictionaries';

export async function generateMetadata({ params }: PageProps<'/[lang]/admin/products/new'>) {
  const { lang } = await params;
  return pageTitle(lang, (text) => text.addProductTitle);
}

export default async function NewProductPage({ params }: PageProps<'/[lang]/admin/products/new'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const staff = await requireStaff(lang);
  const tags = await getTags(lang).catch((error: unknown) => {
    console.error('The API could not be asked for the tags:', error);
    return null;
  });

  if (!staff || !tags) {
    return (
      <main className="grow px-6">
        <LoadError
          message={text.adminLoadError}
          retry={text.retry}
          href={`/${lang}/admin/products/new`}
        />
      </main>
    );
  }

  return (
    <AdminShell locale={lang} current="products" title={text.addProductTitle} staff={staff}>
      {staff.role === 'ADMIN' ? (
        <CreateProductForm locale={lang} tags={tags} />
      ) : (
        <p className="rounded-2xl bg-white p-6">{text.demoProductsNote}</p>
      )}
    </AdminShell>
  );
}
