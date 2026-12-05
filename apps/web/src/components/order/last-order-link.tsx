import Link from 'next/link';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { SECOND_BUTTON } from '../cart/styles';
import { LinkPending } from '../link-pending';

/** Offered with an empty box, to a browser whose box became an order. */
export function LastOrderLink({ locale, number }: { locale: Locale; number?: string | null }) {
  if (!number) return null;
  return (
    <p className="mt-4">
      <Link href={`/${locale}/orders/${number}`} className={SECOND_BUTTON}>
        <LinkPending>{getDictionary(locale).lastOrder}</LinkPending>
      </Link>
    </p>
  );
}
