import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Staff } from '../../api/auth';
import { type Locale, otherLocale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { LanguageSwitch } from '../language-switch';
import { LinkPending } from '../link-pending';
import { LogoutButton } from './logout-button';

// The grape focus ring does not show on plum.
const SIDE_LINK =
  'flex min-h-12 items-center rounded-2xl px-4 font-medium focus-visible:outline-sunny';

export type AdminPage = 'overview' | 'orders' | 'products';

const MENU = [
  { page: 'overview', path: '', label: 'adminOverview' },
  { page: 'orders', path: '/orders', label: 'adminOrders' },
  { page: 'products', path: '/products', label: 'adminProducts' },
] as const;

/** The dashboard's frame: its menu, the page's title, and who is logged in. */
export function AdminShell({
  locale,
  current,
  title,
  staff,
  children,
}: {
  locale: Locale;
  /** Which page of the menu this is. */
  current: AdminPage;
  title: ReactNode;
  staff: Staff;
  children: ReactNode;
}) {
  const text = getDictionary(locale);
  const [before, after] = text.loggedInAs.split('{email}');
  // The accented word comes after the other in both languages: which one is the shop's
  // name differs.
  const [brand] = text.adminBrand.split('{accent}');

  return (
    <div className="bg-mist flex grow flex-col md:flex-row">
      {/* All of the sidebar, so that nothing in it is outside a landmark. */}
      <nav
        aria-label={text.adminMenuLabel}
        className="bg-plum text-cream flex flex-col gap-2 px-4 py-6 md:w-60 md:shrink-0"
      >
        <p className="font-display px-4 pb-3 text-2xl font-extrabold">
          {brand}
          <span className="text-sunny">{text.adminBrandAccent}</span>
        </p>
        <ul>
          {MENU.map(({ page, path, label }) => (
            <li key={page}>
              <Link
                href={`/${locale}/admin${path}`}
                aria-current={page === current ? 'page' : undefined}
                className={`${SIDE_LINK} ${page === current ? 'bg-sunny text-plum' : ''}`}
              >
                <LinkPending>{text[label]}</LinkPending>
              </Link>
            </li>
          ))}
        </ul>
        <a href={`/${locale}`} className={`${SIDE_LINK} underline`}>
          {text.adminViewStore}
        </a>
      </nav>

      <main className="flex min-w-0 grow flex-col gap-6 p-4 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="font-display text-4xl font-extrabold">{title}</h1>
          <div className="flex flex-wrap items-start gap-3">
            <LanguageSwitch target={otherLocale(locale)} label={text.languageSwitch} />
            <LogoutButton locale={locale} />
          </div>
        </div>
        {staff.role === 'DEMO' ? (
          <p className="bg-sunny rounded-2xl px-4 py-3 font-medium">{text.demoRole}</p>
        ) : (
          <p className="text-muted wrap-anywhere">
            {before}
            <bdi dir="ltr">{staff.email}</bdi>
            {after}
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
