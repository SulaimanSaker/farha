'use server';

// The Farfoor form posts here. It is a public endpoint, so every field is read as anything
// at all, and the API checks the conversation again. Nothing typed is logged or stored.
import type { ProductSummary } from '../api/catalog';
import { sendChange } from '../api/change';
import { currentVisitor, formField, formLocale } from '../cart/form-request';
import { readBoxToken } from '../cart/token';
import { DEFAULT_LOCALE } from '../i18n/config';
import { getDictionary } from '../i18n/dictionaries';
import {
  cleanLine,
  composeQuestion,
  countCharacters,
  readConversation,
  readGifts,
  turnsToSend,
} from './conversation';
import {
  type FarfoorError,
  type FarfoorFieldError,
  type FarfoorState,
  MAX_QUESTIONS,
  MAX_REPLY_CHARACTERS,
  MAX_SHOPPER_CHARACTERS,
  NOTHING_TYPED,
  questionsIn,
  type Said,
  type Typed,
} from './state';

/** Longer than the API gives the model, so that its own answer arrives first. */
const ANSWER_TIMEOUT_MS = 30_000;

const isFarfoorError = (code: string): code is FarfoorError =>
  Object.hasOwn(getDictionary(DEFAULT_LOCALE).farfoorErrors, code);

/** Farfoor's answer, or null when it is not one. */
function readAnswer(body: unknown): { reply: string; gifts: ProductSummary[] } | null {
  const { reply, gifts } = (body ?? {}) as { reply?: unknown; gifts?: unknown };
  if (typeof reply !== 'string') return null;
  const cleaned = cleanLine(reply);
  if (!cleaned || countCharacters(cleaned) > MAX_REPLY_CHARACTERS) return null;
  return { reply: cleaned, gifts: readGifts(gifts) };
}

export async function askFarfoor(_previous: FarfoorState, form: FormData): Promise<FarfoorState> {
  if (formField(form, 'intent') === 'restart') return null;
  const locale = formLocale(form);
  const conversation = readConversation(formField(form, 'conversation'));
  const typed: Typed = {
    text: formField(form, 'message'),
    recipient: formField(form, 'recipient'),
    occasion: formField(form, 'occasion'),
    budget: formField(form, 'budget'),
  };
  const refused = (fieldError: FarfoorFieldError) => ({
    conversation,
    typed,
    error: null,
    fieldError,
  });

  // A full conversation has no form to send, so this is not the page's: it says it is full.
  if (questionsIn(conversation) >= MAX_QUESTIONS) {
    return { conversation, typed, error: null, fieldError: null };
  }
  const first = conversation.length === 0;
  const question = composeQuestion(typed, first, locale);
  if (!question) return refused(first ? 'EMPTY_START' : 'EMPTY');
  if (countCharacters(question) > MAX_SHOPPER_CHARACTERS) {
    return refused(first ? 'TOO_LONG_START' : 'TOO_LONG');
  }

  const result = await sendChange<unknown>({
    method: 'POST',
    path: '/farfoor/messages',
    locale,
    // Only so that the API can mark the visitor for OpenAI with a one-way hash of it.
    token: await readBoxToken(),
    visitor: await currentVisitor(),
    body: { turns: turnsToSend(conversation, question) },
    timeoutMs: ANSWER_TIMEOUT_MS,
  });
  const answer = result.ok ? readAnswer(result.body) : null;
  if (answer) {
    const asked: Said = { from: 'shopper', text: question, gifts: [] };
    const replied: Said = { from: 'farfoor', text: answer.reply, gifts: answer.gifts };
    return {
      conversation: [...conversation, asked, replied],
      typed: NOTHING_TYPED,
      error: null,
      fieldError: null,
    };
  }
  const code = result.ok ? 'UNAVAILABLE' : result.code;
  const error = isFarfoorError(code) ? code : 'UNAVAILABLE';
  return { conversation, typed, error, fieldError: null };
}
