'use client';

import { useActionState, useEffect, useRef } from 'react';
import { keepingInput } from '../../cart/submit';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { findOrder } from '../../tracking/actions';
import type { TrackField } from '../../tracking/state';
import { ERROR, MAIN_BUTTON } from '../cart/styles';
import { describe, Field, TextInput } from '../checkout/field';
import { TrackedOrderDetails } from './tracked-order';

/** Asks for the number and email, and shows the order. Works without JavaScript. */
export function TrackForm({ locale }: { locale: Locale }) {
  const text = getDictionary(locale);
  const [state, action, pending] = useActionState(findOrder, null);
  const form = useRef<HTMLFormElement>(null);
  const found = useRef<HTMLHeadingElement>(null);

  // Takes the keyboard to what the press brought: the order, or the first refused field.
  useEffect(() => {
    if (state?.order) found.current?.focus();
    else if (state?.fields.length) {
      form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [state]);

  const said = pending ? null : state;
  const errorOf = (name: TrackField) =>
    said?.fields.includes(name) ? text.trackFieldErrors[name] : undefined;

  return (
    <div className="flex flex-col gap-6">
      {/* First, so that a page loaded again without JavaScript shows it at once. */}
      {said?.order && <TrackedOrderDetails locale={locale} order={said.order} headingRef={found} />}
      <form
        ref={form}
        action={action}
        onSubmit={keepingInput((data) => {
          if (!pending) action(data);
        })}
        // Checked by the API, so that every message is in the page's language.
        noValidate
        className="flex flex-col gap-4"
      >
        <input type="hidden" name="lang" value={locale} />
        <Field name="number" label={text.orderNumberLabel} error={errorOf('number')}>
          <TextInput
            {...describe('number', errorOf('number'))}
            dir="ltr"
            autoCapitalize="characters"
            spellCheck={false}
            maxLength={32}
            defaultValue={state?.values.number}
          />
        </Field>
        <Field name="email" label={text.trackEmailLabel} error={errorOf('email')}>
          <TextInput
            {...describe('email', errorOf('email'))}
            type="email"
            dir="ltr"
            maxLength={254}
            defaultValue={state?.values.email}
          />
        </Field>
        <div role="alert">
          {said?.error && <p className={ERROR}>{text.trackErrors[said.error]}</p>}
          {said && said.fields.length > 0 && <p className={ERROR}>{text.checkFields}</p>}
        </div>
        <p role="status" className="sr-only">
          {pending ? text.trackSearching : ''}
        </p>
        <button type="submit" aria-disabled={pending || undefined} className={MAIN_BUTTON}>
          {pending ? text.trackSearching : text.trackButton}
        </button>
      </form>
    </div>
  );
}
