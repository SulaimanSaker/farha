import type { ProductActionState } from '../../../admin/products-state';
import { getDictionary } from '../../../i18n/dictionaries';
import { formatNumber } from '../../../i18n/format';
import { ERROR } from '../../cart/styles';
import type { Locale } from '../../../i18n/config';

/** What came of the last press: saved, or why not. Empty while one is being saved. */
export function FormResult({
  state,
  pending,
  locale,
}: {
  state: ProductActionState;
  pending: boolean;
  locale: Locale;
}) {
  const text = getDictionary(locale);
  return (
    <div role="status">
      {!pending && state?.kind === 'error' && (
        <p className={ERROR}>{text.adminProductErrors[state.error]}</p>
      )}
      {!pending && state?.kind === 'saved' && (
        <p className="bg-mint rounded-2xl px-4 py-3 font-medium">
          {text.productSaved[state.what].replace(
            '{stock}',
            state.stock === undefined ? '' : formatNumber(state.stock, locale),
          )}
        </p>
      )}
    </div>
  );
}
