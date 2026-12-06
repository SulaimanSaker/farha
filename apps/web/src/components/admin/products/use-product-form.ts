'use client';

import { useActionState } from 'react';
import type { ProductActionState } from '../../../admin/products-state';
import { keepingInput } from '../../../cart/submit';

/**
 * What a product form needs: its state, the action for the form without JavaScript, and
 * a submit that keeps what was typed and ignores a press while one is being saved.
 */
export function useProductForm(
  action: (previous: ProductActionState, form: FormData) => Promise<ProductActionState>,
) {
  const [state, formAction, pending] = useActionState(action, null);
  const onSubmit = keepingInput((data) => {
    if (!pending) formAction(data);
  });
  return { state, formAction, onSubmit, pending };
}
