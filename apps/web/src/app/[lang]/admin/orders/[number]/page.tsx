import { notFound } from 'next/navigation';
import { cache } from 'react';
import { pageTitle } from '../../../../../admin/page-title';
import { loadForStaff } from '../../../../../admin/load';
import { requireStaff } from '../../../../../admin/session';
import { getAdminOrder } from '../../../../../api/admin-orders';
import { AdminShell } from '../../../../../components/admin/admin-shell';
import { OrderDetail } from '../../../../../components/admin/orders/order-detail';
import { LoadError } from '../../../../../components/load-error';
import { hasLocale, type Locale } from '../../../../../i18n/config';
import { getDictionary } from '../../../../../i18n/dictionaries';

/** Asked once per request, for both the page and its title. */
const loadOrder = cache((lang: Locale, number: string) =>
  loadForStaff(lang, (token) => getAdminOrder(token, number, lang)),
);

export async function generateMetadata({ params }: PageProps<'/[lang]/admin/orders/[number]'>) {
  const { lang, number } = await params;
  if (!hasLocale(lang)) return {};
  const answer = await loadOrder(lang, number);
  return pageTitle(lang, (text) => {
    if (!answer) return text.adminOrders;
    return answer.kind === 'ok' ? answer.value.number : text.orderNotFoundTitle;
  });
}

export default async function AdminOrderPage({
  params,
}: PageProps<'/[lang]/admin/orders/[number]'>) {
  const { lang, number } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const staff = await requireStaff(lang);
  const answer = staff && (await loadOrder(lang, number));

  if (!staff || answer === null) {
    return (
      <main className="grow px-6">
        <LoadError
          message={text.adminLoadError}
          retry={text.retry}
          href={`/${lang}/admin/orders/${encodeURIComponent(number)}`}
        />
      </main>
    );
  }
  if (answer.kind !== 'ok') {
    return (
      <AdminShell locale={lang} current="orders" title={text.orderNotFoundTitle} staff={staff}>
        <p className="rounded-2xl bg-white p-6">{text.orderNotFoundText}</p>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      locale={lang}
      current="orders"
      title={<bdi dir="ltr">{answer.value.number}</bdi>}
      staff={staff}
    >
      <OrderDetail locale={lang} order={answer.value} canChange={staff.role === 'ADMIN'} />
    </AdminShell>
  );
}
