import Link from 'next/link';
import { loadBox } from '../../cart/load';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { formatNumber } from '../../i18n/format';
import { LinkPending } from '../link-pending';

/** The way to the gift box, with the number of gifts in it when that is known. */
export async function BoxLink({ locale }: { locale: Locale }) {
  const text = getDictionary(locale);
  const count = (await loadBox(locale))?.count ?? 0;

  return (
    <Link
      href={`/${locale}/gift-box`}
      className="bg-sunny relative inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-full px-3 font-bold sm:px-5"
    >
      <LinkPending>
        {/* On narrow screens a picture stands for the words, which stay readable aloud. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          className="inline size-6 sm:hidden"
        >
          <path d="M4 11h16v10H4zM3 7h18v4H3zM12 7v14M12 7S6 7 7 4s5 3 5 3 4-6 5-3-5 3-5 3" />
        </svg>
        <span className="max-sm:sr-only">{text.giftBox}</span>
        {count > 0 && (
          // On narrow screens a badge on the picture, so that the header does not grow.
          <span className="max-sm:bg-plum max-sm:text-cream max-sm:absolute max-sm:-end-1 max-sm:-top-1 max-sm:rounded-full max-sm:px-1.5 max-sm:text-xs">
            {' '}
            <span className="max-sm:sr-only">(</span>
            {formatNumber(count, locale)}
            <span className="max-sm:sr-only">)</span>
          </span>
        )}
      </LinkPending>
    </Link>
  );
}
