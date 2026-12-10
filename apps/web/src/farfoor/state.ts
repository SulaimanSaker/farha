// What the Farfoor page holds, and what its form sends back.
import type { ProductSummary } from '../api/catalog';
import type { AddValues } from '../cart/state';
import type { Dictionary } from '../i18n/dictionaries/en';

/** The API's limits (apps/api/src/farfoor/farfoor-limits.ts). */
export const MAX_SHOPPER_CHARACTERS = 300;
export const MAX_REPLY_CHARACTERS = 600;
export const MAX_GIFTS = 3;
/** How many of the last turns the API reads. */
export const SENT_TURNS = 6;

/** Messages in one conversation on the page, so that what the form carries stays small. */
export const MAX_QUESTIONS = 10;
/** The longest name a quick choice may add to the first message. */
export const MAX_CHOICE_CHARACTERS = 40;
export const BUDGETS_AED = [50, 100, 200] as const;

export interface Said {
  from: 'shopper' | 'farfoor';
  /** Plain text: never shown as HTML. */
  text: string;
  gifts: ProductSummary[];
}

/** What was chosen and typed, so that a form without JavaScript can show it again. */
export interface Typed {
  text: string;
  recipient: string;
  occasion: string;
  budget: string;
}

export type FarfoorError = keyof Dictionary['farfoorErrors'];
export type FarfoorFieldError = keyof Dictionary['farfoorFieldErrors'];

export type FarfoorState = null | {
  /** Oldest first. */
  conversation: Said[];
  typed: Typed;
  error: FarfoorError | null;
  fieldError: FarfoorFieldError | null;
};

export const NOTHING_TYPED: Typed = { text: '', recipient: '', occasion: '', budget: '' };

export const questionsIn = (conversation: Said[]) =>
  conversation.filter((said) => said.from === 'shopper').length;

export type CardError = keyof Dictionary['cardErrors'];

/** What the card message helper sends back. */
export type CardState = null | {
  /** What the gift's form held, so that a form without JavaScript can show it again. */
  values: AddValues;
  recipient: string;
  occasion: string;
  /** Farfoor's message, not yet in the card: only a press puts it there. */
  suggestion: string | null;
  /** True when the suggestion was just put in the card. */
  used: boolean;
  error: CardError | null;
};
