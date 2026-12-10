'use client';

import { useActionState, useEffect, useRef } from 'react';
import { keepingInput } from '../../cart/submit';
import { askFarfoor } from '../../farfoor/actions';
import {
  MAX_QUESTIONS,
  MAX_SHOPPER_CHARACTERS,
  NOTHING_TYPED,
  questionsIn,
} from '../../farfoor/state';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { ERROR, MAIN_BUTTON, SECOND_BUTTON } from '../cart/styles';
import { describe, Field, TextInput } from '../checkout/field';
import { ConversationView } from './conversation-view';
import { type Choices, QuickChoices } from './quick-choices';

/**
 * The conversation and the form that adds to it. The form carries the whole conversation,
 * so it works without JavaScript, and nothing of it is kept anywhere else: a reload or the
 * other language starts again.
 */
export function FarfoorChat({ locale, choices }: { locale: Locale; choices: Choices }) {
  const text = getDictionary(locale);
  const [state, action, pending] = useActionState(askFarfoor, null);
  const message = useRef<HTMLInputElement>(null);
  const startOver = useRef<HTMLButtonElement>(null);
  const before = useRef(state);

  const conversation = state?.conversation ?? [];
  const typed = state?.typed ?? NOTHING_TYPED;
  const said = pending ? null : state;
  const first = conversation.length === 0;
  const full = questionsIn(conversation) >= MAX_QUESTIONS;
  const fieldError = said?.fieldError ? text.farfoorFieldErrors[said.fieldError] : undefined;
  const last = conversation.at(-1);
  const answered = said && !said.error && !said.fieldError && last?.from === 'farfoor';

  // The button pressed may be gone, so the keyboard goes where the shopper goes next: the
  // message, or "Start over" once the chat is full. After a refusal it stays where it was.
  useEffect(() => {
    if (state === before.current) return;
    before.current = state;
    if (state?.error) return;
    if (state && questionsIn(state.conversation) >= MAX_QUESTIONS) startOver.current?.focus();
    else message.current?.focus();
  }, [state]);

  return (
    <div className="flex flex-col gap-6">
      <ConversationView
        conversation={conversation}
        thinking={pending}
        locale={locale}
        text={text}
      />
      <form
        action={action}
        onSubmit={keepingInput((data) => {
          if (!pending) action(data);
        })}
        noValidate
        className="flex flex-col gap-4"
      >
        <input type="hidden" name="lang" value={locale} />
        <input type="hidden" name="conversation" value={JSON.stringify(conversation)} />
        {first && <QuickChoices choices={choices} typed={typed} locale={locale} text={text} />}
        {full ? (
          <p className="font-medium">{text.farfoorFull}</p>
        ) : (
          <Field name="message" label={text.farfoorMessageLabel} error={fieldError}>
            <TextInput
              // A new field after each answer, so that the one sent does not stay in it.
              key={conversation.length}
              ref={message}
              {...describe('message', fieldError)}
              required={!first}
              dir="auto"
              maxLength={MAX_SHOPPER_CHARACTERS}
              defaultValue={typed.text}
            />
          </Field>
        )}
        <div role="alert">
          {said?.error && <p className={ERROR}>{text.farfoorErrors[said.error]}</p>}
        </div>
        <p role="status" className="sr-only">
          {pending ? text.farfoorThinking : answered ? `${text.farfoorSaid} ${last.text}` : ''}
        </p>
        <div className="flex flex-wrap gap-3">
          {!full && (
            <button
              type="submit"
              name="intent"
              value="ask"
              aria-disabled={pending || undefined}
              className={MAIN_BUTTON}
            >
              {pending ? text.farfoorSending : text.farfoorSend}
            </button>
          )}
          {!first && (
            <button
              type="submit"
              ref={startOver}
              name="intent"
              value="restart"
              aria-disabled={pending || undefined}
              className={SECOND_BUTTON}
            >
              {text.farfoorStartOver}
            </button>
          )}
        </div>
        <p className="text-sm">{text.farfoorNotice}</p>
      </form>
    </div>
  );
}
