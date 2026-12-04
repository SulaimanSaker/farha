import type { Locale } from '../../i18n/config';
import type { Dictionary } from '../../i18n/dictionaries/en';
import { formatNumber } from '../../i18n/format';
import {
  MAX_SEARCH_LENGTH,
  type ShopQuery,
  countFilters,
  SORTS,
  type Sort,
  TAG_TYPES,
  toSearchParams,
} from '../../shop/query';
import { COLLAPSIBLE } from './collapsible';
import { FiltersButton } from './filters-area';
import { ShopForm } from './shop-form';
import { SyncedInput, SyncedSelect } from './synced-fields';

// The placeholder color keeps hints readable: the default is too faint.
const FIELD =
  'border-plum placeholder:text-plum/70 min-h-11 w-full rounded-full border-2 bg-white px-4';
// Digits as typed on English, Arabic and Persian keyboards. A "number" field would
// refuse the last two.
const DIGITS = '[0-9٠-٩۰-۹]*';

const SORT_LABELS = {
  newest: 'sortNewest',
  price_asc: 'sortPriceAsc',
  price_desc: 'sortPriceDesc',
} as const satisfies Record<Sort, keyof Dictionary>;

/** The fields for search, price and order. */
export function SearchForm({
  locale,
  query,
  text,
}: {
  locale: Locale;
  query: ShopQuery;
  text: Dictionary;
}) {
  const address = toSearchParams(query).toString();
  const count = countFilters(query);
  const filtersLabel =
    count > 0 ? `${text.filtersLabel} (${formatNumber(count, locale)})` : text.filtersLabel;
  const prices = [
    ['min', text.minPriceLabel],
    ['max', text.maxPriceLabel],
  ] as const;

  return (
    <ShopForm
      locale={locale}
      submitLabel={text.showGifts}
      pendingLabel={text.searching}
      className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[2fr_1fr_1fr_1.5fr_auto]"
    >
      <label className="col-span-2 font-bold lg:col-span-1">
        {text.searchLabel}
        <SyncedInput
          type="search"
          address={address}
          name="q"
          value={query.q}
          maxLength={MAX_SEARCH_LENGTH}
          placeholder={text.searchPlaceholder}
          className={`${FIELD} font-normal`}
        />
      </label>
      <FiltersButton label={filtersLabel} />
      {prices.map(([name, label]) => (
        <label key={name} className={`${COLLAPSIBLE} font-bold`}>
          {label}
          <SyncedInput
            type="text"
            address={address}
            name={name}
            value={String(query[name] ?? '')}
            pattern={DIGITS}
            maxLength={7}
            inputMode="numeric"
            className={`${FIELD} font-normal`}
          />
        </label>
      ))}
      <label className={`${COLLAPSIBLE} col-span-2 font-bold lg:col-span-1`}>
        {text.sortLabel}
        <SyncedSelect
          name="sort"
          value={query.sort}
          address={address}
          className={`${FIELD} font-normal`}
        >
          {SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {text[SORT_LABELS[sort]]}
            </option>
          ))}
        </SyncedSelect>
      </label>
      {/* The chosen tags go along, so that searching does not drop them. */}
      {TAG_TYPES.flatMap((type) =>
        query[type].map((slug) => (
          <input key={`${type}-${slug}`} type="hidden" name={type} value={slug} />
        )),
      )}
    </ShopForm>
  );
}
