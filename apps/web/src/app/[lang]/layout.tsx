import type { Metadata } from 'next';
import { Baloo_Bhaijaan_2, Rubik } from 'next/font/google';
import { notFound } from 'next/navigation';
import { direction, hasLocale, LOCALES } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import '../globals.css';

// Both fonts cover Arabic and Latin letters.
const baloo = Baloo_Bhaijaan_2({ subsets: ['arabic', 'latin'], variable: '--font-baloo' });
const rubik = Rubik({ subsets: ['arabic', 'latin'], variable: '--font-rubik' });

export function generateStaticParams() {
  return LOCALES.map((lang) => ({ lang }));
}

export async function generateMetadata({ params }: LayoutProps<'/[lang]'>): Promise<Metadata> {
  const { lang } = await params;
  if (!hasLocale(lang)) return {};
  const text = getDictionary(lang);
  return {
    title: text.siteTitle,
    description: text.siteDescription,
    icons: { icon: '/images/icon.svg' },
  };
}

/** The document itself. The shop and the dashboard each add their own frame. */
export default async function RootLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();

  return (
    <html lang={lang} dir={direction(lang)} className={`${baloo.variable} ${rubik.variable}`}>
      <body className="bg-cream font-body text-plum flex min-h-screen flex-col">{children}</body>
    </html>
  );
}
