// What the product forms send back to themselves.
import type { Dictionary } from '../i18n/dictionaries/en';

export type ProductError = keyof Dictionary['adminProductErrors'];

/** What was saved, for the words that tell the person. */
export type Saved = 'details' | 'shown' | 'hidden' | 'variantAdded' | 'variantSaved' | 'stock';

export type ProductActionState =
  | null
  /** `stock`: what a variant has now, when it was the stock that changed. */
  | { kind: 'saved'; what: Saved; stock?: number }
  /** `fields`: the names of the form's fields that were not right. */
  | { kind: 'error'; error: ProductError; fields: string[] };
