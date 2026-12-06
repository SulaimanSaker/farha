import type { Metadata } from 'next';
import { hasLocale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';

export async function generateMetadata({
  params,
}: LayoutProps<'/[lang]/admin'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const text = getDictionary(lang);
  return {
    title: `${text.adminTitle} · ${text.brand}`,
    // Staff pages are kept out of search engines.
    robots: { index: false, follow: false },
  };
}

// No check of who is logged in here: see requireStaff.
export default function AdminLayout({ children }: LayoutProps<'/[lang]/admin'>) {
  return children;
}
