'use client';

import { saveDetails } from '../../../admin/products-actions';
import type { AdminProduct } from '../../../api/admin-products';
import type { Tags } from '../../../api/catalog';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { MAIN_BUTTON } from '../../cart/styles';
import { DetailsFields } from './fields';
import { FormResult } from './form-result';
import { useProductForm } from './use-product-form';

/** The words, price and tags of a product that exists. */
export function DetailsForm({
  locale,
  product,
  tags,
}: {
  locale: Locale;
  product: AdminProduct;
  tags: Tags;
}) {
  const text = getDictionary(locale);
  const { state, formAction, onSubmit, pending } = useProductForm(saveDetails);
  const invalid = state?.kind === 'error' ? state.fields : [];

  return (
    <form action={formAction} onSubmit={onSubmit} className="flex flex-col gap-4">
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="slug" value={product.slug} />
      {/* The fields start again from what is saved whenever it changes, also after a refusal. */}
      <div key={product.updatedAt} className="flex flex-col gap-4">
        <input type="hidden" name="basedOn" value={product.updatedAt} />
        <p>
          {text.productAddress}: <bdi dir="ltr">{product.slug}</bdi>. {text.productAddressNote}
        </p>
        <DetailsFields
          prefix="details"
          locale={locale}
          tags={tags}
          values={{
            nameEn: product.nameEn,
            nameAr: product.nameAr,
            descriptionEn: product.descriptionEn,
            descriptionAr: product.descriptionAr,
            priceFils: product.priceFils,
            tags: product.tags,
          }}
          invalid={invalid}
        />
      </div>
      <FormResult state={state} pending={pending} locale={locale} />
      <div>
        <button type="submit" aria-disabled={pending || undefined} className={MAIN_BUTTON}>
          {pending ? text.savingDetails : text.saveDetailsButton}
        </button>
      </div>
    </form>
  );
}
