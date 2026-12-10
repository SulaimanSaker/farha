'use server';

// A gift's form posts here, whichever of its buttons was pressed: adding the gift, or
// Farfoor's card message. One action for the form, because React cannot tell apart the
// state of two actions in one form without JavaScript. Every field is read as anything at
// all.
import { putCard, writeCard } from '../farfoor/card-actions';
import { addToBox } from './actions';
import { formField } from './form-request';
import type { GiftFormState } from './state';

export async function sendGiftForm(
  previous: GiftFormState,
  form: FormData,
): Promise<GiftFormState> {
  const intent = formField(form, 'intent');
  if (intent === 'write') return { add: null, card: await writeCard(form) };
  if (intent === 'use') return { add: null, card: putCard(form) };
  const add = await addToBox(null, form);
  // A suggestion stays until the gift is added, so that a failed add does not cost another.
  return { add, card: add?.status === 'error' ? (previous?.card ?? null) : null };
}
