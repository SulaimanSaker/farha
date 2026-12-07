import Link from 'next/link';
import { notFound } from 'next/navigation';
import { LinkPending } from '../../../components/link-pending';
import { SiteHeader } from '../../../components/site-header';
import { hasLocale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';

/** The shop's frame: the header and the footer around every page a shopper sees. */
export default async function ShopLayout({ children, params }: LayoutProps<'/[lang]'>) {
  const { lang } = await params;
  if (!hasLocale(lang)) notFound();
  const text = getDictionary(lang);
  const links = [
    { href: `/${lang}/track`, label: text.trackTitle },
    // Where visitors find the dashboard, to look around it (ADR 0006).
    { href: `/${lang}/admin`, label: text.adminTitle },
  ];

  return (
    <>
      <SiteHeader locale={lang} />
      <main className="mx-auto w-full max-w-6xl grow px-6 py-8">{children}</main>
      <footer className="bg-plum text-cream px-6 py-8 text-center">
        <p className="flex flex-wrap justify-center gap-x-6">
          {links.map(({ href, label }) => (
            // The grape focus ring is faint on plum.
            <Link
              key={href}
              href={href}
              className="focus-visible:outline-sunny inline-flex min-h-11 items-center underline"
            >
              <LinkPending>{label}</LinkPending>
            </Link>
          ))}
        </p>
        <p>{text.footer}</p>
      </footer>
    </>
  );
}
