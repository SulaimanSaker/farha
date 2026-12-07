import { notFound } from 'next/navigation';
import { pageTitle } from '../../../admin/page-title';
import { loadForStaff } from '../../../admin/load';
import { requireStaff } from '../../../admin/session';
import { getAdminStats } from '../../../api/admin-stats';
import { AdminShell } from '../../../components/admin/admin-shell';
import { Overview } from '../../../components/admin/overview/overview';
import { LoadError } from '../../../components/load-error';
import { hasLocale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';

export async function generateMetadata({ params }: PageProps<'/[lang]/admin'>) {
  const { lang } = await params;
  return pageTitle(lang, (text) => text.adminOverview);
}

export default async function AdminOverviewPage({ params }: PageProps<'/[lang]/admin'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const staff = await requireStaff(lang);
  const answer = staff && (await loadForStaff(lang, (token) => getAdminStats(token, lang)));

  if (!staff || answer?.kind !== 'ok') {
    return (
      <main className="grow px-6">
        <LoadError message={text.adminLoadError} retry={text.retry} href={`/${lang}/admin`} />
      </main>
    );
  }

  return (
    <AdminShell locale={lang} current="overview" title={text.adminOverview} staff={staff}>
      <Overview locale={lang} stats={answer.value} />
    </AdminShell>
  );
}
