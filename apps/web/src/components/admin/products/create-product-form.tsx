'use client';

import { createProduct } from '../../../admin/products-actions';
import type { Tags } from '../../../api/catalog';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { MAIN_BUTTON } from '../../cart/styles';
import { DetailsFields, NO_DETAILS, NO_VARIANT, VariantFields } from './fields';
import { FormResult } from './form-result';
import { useProductForm } from './use-product-form';

const SECTION = 'flex flex-col gap-4 rounded-2xl bg-white p-5';

/** A new product and its first variant. It is made hidden. */
export function CreateProductForm({ locale, tags }: { locale: Locale; tags: Tags }) {
  const text = getDictionary(locale);
  const { state, formAction, onSubmit, pending } = useProductForm(createProduct);
  const invalid = state?.kind === 'error' ? state.fields : [];

  return (
    <form action={formAction} onSubmit={onSubmit} className="flex flex-col gap-6">
      <input type="hidden" name="lang" value={locale} />
      <p>{text.addProductNote}</p>
      <section aria-labelledby="new-details" className={SECTION}>
        <h2 id="new-details" className="font-display text-2xl font-extrabold">
          {text.productDetailsTitle}
        </h2>
        <p className="text-muted">{text.productAddressNote}</p>
        <DetailsFields
          prefix="new"
          locale={locale}
          tags={tags}
          values={NO_DETAILS}
          invalid={invalid}
        />
      </section>
      <section aria-labelledby="new-variant" className={SECTION}>
        <h2 id="new-variant" className="font-display text-2xl font-extrabold">
          {text.firstVariantTitle}
        </h2>
        <VariantFields
          prefix="new-variant"
          locale={locale}
          values={NO_VARIANT}
          invalid={invalid}
          isNew
        />
      </section>
      <FormResult state={state} pending={pending} locale={locale} />
      <div>
        <button type="submit" aria-disabled={pending || undefined} className={MAIN_BUTTON}>
          {pending ? text.addingProduct : text.addProductButton}
        </button>
      </div>
    </form>
  );
}
