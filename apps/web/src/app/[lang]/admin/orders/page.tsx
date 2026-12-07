import { notFound } from 'next/navigation';
import { pageTitle } from '../../../../admin/page-title';
import { loadForStaff } from '../../../../admin/load';
import { parseOrdersQuery } from '../../../../admin/orders-query';
import { requireStaff } from '../../../../admin/session';
import { getAdminOrders } from '../../../../api/admin-orders';
import { AdminShell } from '../../../../components/admin/admin-shell';
import { OrderList } from '../../../../components/admin/orders/order-list';
import { LoadError } from '../../../../components/load-error';
import { hasLocale } from '../../../../i18n/config';
import { getDictionary } from '../../../../i18n/dictionaries';

export async function generateMetadata({ params }: PageProps<'/[lang]/admin/orders'>) {
  const { lang } = await params;
  return pageTitle(lang, (text) => text.adminOrders);
}

export default async function AdminOrdersPage({
  params,
  searchParams,
}: PageProps<'/[lang]/admin/orders'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const query = parseOrdersQuery(await searchParams);
  const staff = await requireStaff(lang);
  const answer = staff && (await loadForStaff(lang, (token) => getAdminOrders(token, query, lang)));

  if (!staff || answer?.kind !== 'ok') {
    return (
      <main className="grow px-6">
        <LoadError
          message={text.adminLoadError}
          retry={text.retry}
          href={`/${lang}/admin/orders`}
        />
      </main>
    );
  }

  return (
    <AdminShell locale={lang} current="orders" title={text.adminOrders} staff={staff}>
      <OrderList locale={lang} list={answer.value} query={query} />
    </AdminShell>
  );
}
