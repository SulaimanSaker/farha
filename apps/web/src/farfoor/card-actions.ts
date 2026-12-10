// Farfoor's card message on a gift's page. Server only, and not a "use server" file: the
// gift's form action calls these (cart/gift-form.ts). Every field is read as anything at
// all. Only the gift and the chosen tags are sent: nothing typed reaches the model.
import { sendChange } from '../api/change';
import { currentVisitor, formField, formLocale } from '../cart/form-request';
import type { AddValues } from '../cart/state';
import { readBoxToken } from '../cart/token';
import { DEFAULT_LOCALE } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import { asCardMessage } from './conversation';
import type { CardError, CardState } from './state';

// The same as the API's, so that a form that cannot be right costs no request.
const PRODUCT_SLUG = /^[a-z0-9-]{1,255}$/;
const TAG_SLUG = /^[a-z0-9-]{1,50}$/;
/** As for the chat: longer than the API gives the model. */
const ANSWER_TIMEOUT_MS = 30_000;

const isCardError = (code: string): code is CardError =>
  Object.hasOwn(getDictionary(DEFAULT_LOCALE).cardErrors, code);

const tag = (value: string) => (TAG_SLUG.test(value) ? value : null);

/** The gift's form as it was sent, with nothing written yet. */
function formState(form: FormData): NonNullable<CardState> {
  const values: AddValues = {
    sku: formField(form, 'sku'),
    wrap: formField(form, 'wrap'),
    message: formField(form, 'message'),
    quantity: Number(formField(form, 'quantity')),
  };
  return {
    values,
    recipient: formField(form, 'recipient'),
    occasion: formField(form, 'occasion'),
    suggestion: null,
    used: false,
    error: null,
  };
}

/** "Use it" without JavaScript: the suggestion goes into the card. */
export function putCard(form: FormData): CardState {
  const said = formState(form);
  const suggestion = asCardMessage(formField(form, 'suggestion'));
  if (!suggestion) return said;
  return { ...said, values: { ...said.values, message: suggestion }, used: true };
}

export async function writeCard(form: FormData): Promise<CardState> {
  const said = formState(form);
  const chosen = { recipient: said.recipient, occasion: said.occasion };
  const product = formField(form, 'product');
  if (!PRODUCT_SLUG.test(product)) return { ...said, error: 'PRODUCT_NOT_FOUND' };
  const result = await sendChange<{ message?: unknown }>({
    method: 'POST',
    path: '/farfoor/card-message',
    locale: formLocale(form),
    // Only so that the API can mark the visitor for OpenAI with a one-way hash of it.
    token: await readBoxToken(),
    visitor: await currentVisitor(),
    body: { product, recipient: tag(chosen.recipient), occasion: tag(chosen.occasion) },
    timeoutMs: ANSWER_TIMEOUT_MS,
  });
  const message = result.ok && typeof result.body.message === 'string' ? result.body.message : '';
  const suggestion = asCardMessage(message);
  if (suggestion) return { ...said, suggestion };
  const code = result.ok ? 'UNAVAILABLE' : result.code;
  return { ...said, error: isCardError(code) ? code : 'UNAVAILABLE' };
}
