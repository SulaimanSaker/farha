'use client';

import { changeStock, saveVariant } from '../../../admin/products-actions';
import type { AdminVariant } from '../../../api/admin-products';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { formatNumber } from '../../../i18n/format';
import { MAIN_BUTTON, SECOND_BUTTON } from '../../cart/styles';
import { Field, TextInput } from '../../checkout/field';
import { toVariantValues, VariantFields } from './fields';
import { FormResult } from './form-result';
import { useProductForm } from './use-product-form';

/** One variant: its names and color, and its stock, which is only ever added to or taken from. */
export function VariantCard({
  locale,
  slug,
  variant,
}: {
  locale: Locale;
  slug: string;
  variant: AdminVariant;
}) {
  const text = getDictionary(locale);
  const look = useProductForm(saveVariant);
  const stock = useProductForm(changeStock);
  const invalidLook = look.state?.kind === 'error' ? look.state.fields : [];
  const invalidStock = stock.state?.kind === 'error' ? stock.state.fields : [];
  const hidden = (
    <>
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="sku" value={variant.sku} />
    </>
  );
  const amountId = `stock-${variant.sku}`;

  return (
    <li className="flex flex-col gap-4 rounded-2xl bg-white p-5">
      <h3 className="font-display text-xl font-bold">
        <bdi dir="ltr">{variant.sku}</bdi>
      </h3>

      <form
        action={look.formAction}
        onSubmit={look.onSubmit}
        aria-label={`${text.saveVariantButton}: ${variant.sku}`}
        className="flex flex-col gap-4"
      >
        {hidden}
        <div
          key={`${variant.nameEn}|${variant.nameAr}|${variant.colorHex}`}
          className="flex flex-col gap-4"
        >
          <VariantFields
            prefix={`look-${variant.sku}`}
            locale={locale}
            values={toVariantValues(variant)}
            invalid={invalidLook}
            isNew={false}
          />
        </div>
        <FormResult state={look.state} pending={look.pending} locale={locale} />
        <div>
          <button type="submit" aria-disabled={look.pending || undefined} className={SECOND_BUTTON}>
            {look.pending ? text.savingVariant : text.saveVariantButton}
          </button>
        </div>
      </form>

      <form
        action={stock.formAction}
        onSubmit={stock.onSubmit}
        aria-label={`${text.stockAmount}: ${variant.sku}`}
        className="border-plum/20 flex flex-col gap-3 border-t-2 pt-4"
      >
        {hidden}
        <p className="font-bold">
          {text.stockNow.replace('{stock}', formatNumber(variant.stock, locale))}
        </p>
        <p className="text-muted text-sm">{text.stockNote}</p>
        <Field
          name={amountId}
          label={text.stockAmount}
          error={invalidStock.includes('amount') ? text.fieldCheck : undefined}
        >
          <TextInput
            id={amountId}
            name="amount"
            required
            dir="ltr"
            inputMode="numeric"
            maxLength={6}
            aria-invalid={invalidStock.includes('amount') ? true : undefined}
            aria-describedby={invalidStock.includes('amount') ? `${amountId}-error` : undefined}
          />
        </Field>
        <FormResult state={stock.state} pending={stock.pending} locale={locale} />
        <div className="flex flex-wrap gap-3">
          {/* The first button is the one Enter presses. */}
          <button
            type="submit"
            name="direction"
            value="add"
            aria-disabled={stock.pending || undefined}
            className={MAIN_BUTTON}
          >
            {text.stockAdd}
          </button>
          <button
            type="submit"
            name="direction"
            value="remove"
            aria-disabled={stock.pending || undefined}
            className={SECOND_BUTTON}
          >
            {text.stockRemove}
          </button>
        </div>
      </form>
    </li>
  );
}
