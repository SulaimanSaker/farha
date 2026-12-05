// What the gift box forms send back, and the limits they show. The API enforces them.
import type { Dictionary } from '../i18n/dictionaries/en';

export const MAX_QUANTITY = 10;
export const MAX_MESSAGE_LENGTH = 120;

export type BoxError = keyof Dictionary['boxErrors'];

/** What was typed, so that a form without JavaScript can show it again. */
export interface AddValues {
  sku: string;
  wrap: string;
  message: string;
  quantity: number;
}

export type AddState =
  | null
  | { status: 'added'; count: number; values: AddValues }
  | { status: 'error'; error: BoxError; values: AddValues };

export type ChangeState =
  | null
  | { status: 'updated' | 'removed'; count: number; lineId: number }
  | { status: 'error'; error: BoxError; lineId: number };
