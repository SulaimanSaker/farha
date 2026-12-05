import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { formatNumber } from '../../i18n/format';

export interface OrderLineView {
  name: string;
  variantName: string | null;
  /** Ready to show, with its price, or null. */
  wrap: string | null;
  message: string | null;
  quantity: number;
  total: string;
}

/** One line of what is, or was, ordered. Nothing here can be changed. */
export function OrderLine({
  locale,
  line,
  problem,
}: {
  locale: Locale;
  line: OrderLineView;
  /** Why this line cannot be ordered, if it cannot. */
  problem?: string;
}) {
  const text = getDictionary(locale);

  return (
    <li className="flex flex-wrap justify-between gap-x-6 gap-y-2 py-4">
      <div className="min-w-0">
        <p className="font-bold">{line.name}</p>
        {line.variantName && (
          <p>
            {text.variantLabel}: {line.variantName}
          </p>
        )}
        <p>{text.quantityShown.replace('{count}', formatNumber(line.quantity, locale))}</p>
        {line.wrap && <p>{line.wrap}</p>}
        {line.message && (
          <p className="wrap-anywhere">
            {text.cardLabel}: <bdi>{line.message}</bdi>
          </p>
        )}
        {problem && <p className="bg-coral mt-2 rounded-2xl px-4 py-2 font-medium">{problem}</p>}
      </div>
      <p className="ms-auto font-bold">
        <bdi>{line.total}</bdi>
      </p>
    </li>
  );
}
