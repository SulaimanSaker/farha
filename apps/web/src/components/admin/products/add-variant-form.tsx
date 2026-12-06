'use client';

import { addVariant } from '../../../admin/products-actions';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { MAIN_BUTTON } from '../../cart/styles';
import { NO_VARIANT, VariantFields } from './fields';
import { FormResult } from './form-result';
import { useProductForm } from './use-product-form';

/** A new variant of a product that exists. `count` starts the fields again after each add. */
export function AddVariantForm({
  locale,
  slug,
  count,
}: {
  locale: Locale;
  slug: string;
  count: number;
}) {
  const text = getDictionary(locale);
  const { state, formAction, onSubmit, pending } = useProductForm(addVariant);
  const invalid = state?.kind === 'error' ? state.fields : [];

  return (
    <form action={formAction} onSubmit={onSubmit} className="flex flex-col gap-4">
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="slug" value={slug} />
      <div key={count} className="flex flex-col gap-4">
        <VariantFields
          prefix="add-variant"
          locale={locale}
          values={NO_VARIANT}
          invalid={invalid}
          isNew
        />
      </div>
      <FormResult state={state} pending={pending} locale={locale} />
      <div>
        <button type="submit" aria-disabled={pending || undefined} className={MAIN_BUTTON}>
          {pending ? text.addingVariant : text.addVariantButton}
        </button>
      </div>
    </form>
  );
}
