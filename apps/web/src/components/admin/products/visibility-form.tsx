'use client';

import { setVisibility } from '../../../admin/products-actions';
import type { AdminProduct } from '../../../api/admin-products';
import type { Locale } from '../../../i18n/config';
import { getDictionary } from '../../../i18n/dictionaries';
import { MAIN_BUTTON, SECOND_BUTTON } from '../../cart/styles';
import { FormResult } from './form-result';
import { useProductForm } from './use-product-form';

/** Shows a hidden product in the shop, or hides a shown one. */
export function VisibilityForm({ locale, product }: { locale: Locale; product: AdminProduct }) {
  const text = getDictionary(locale);
  const { state, formAction, onSubmit, pending } = useProductForm(setVisibility);

  return (
    <form action={formAction} onSubmit={onSubmit} className="flex flex-col gap-3">
      <input type="hidden" name="lang" value={locale} />
      <input type="hidden" name="slug" value={product.slug} />
      <input type="hidden" name="visible" value={String(!product.visible)} />
      <FormResult state={state} pending={pending} locale={locale} />
      <div>
        <button
          type="submit"
          aria-disabled={pending || undefined}
          className={product.visible ? SECOND_BUTTON : MAIN_BUTTON}
        >
          {pending ? text.changingVisibility : product.visible ? text.hideButton : text.showButton}
        </button>
      </div>
    </form>
  );
}
