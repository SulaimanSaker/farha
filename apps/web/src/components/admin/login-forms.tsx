'use client';

import { useActionState } from 'react';
import { logIn, lookAround } from '../../admin/actions';
import { keepingInput } from '../../cart/submit';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { ERROR, MAIN_BUTTON, SECOND_BUTTON } from '../cart/styles';
import { describe, Field, TextInput } from '../checkout/field';

/** The login form and the "Look around" button. Both work without JavaScript. */
export function LoginForms({ locale }: { locale: Locale }) {
  const text = getDictionary(locale);
  const [login, logInAction, loggingIn] = useActionState(logIn, null);
  const [demo, demoAction, openingDemo] = useActionState(lookAround, null);
  const pending = loggingIn || openingDemo;
  const language = <input type="hidden" name="lang" value={locale} />;

  return (
    <>
      <form
        action={logInAction}
        onSubmit={keepingInput((data) => {
          if (!pending) logInAction(data);
        })}
        // Checked by the API, so that every message is in the page's language.
        noValidate
        className="flex flex-col gap-4"
      >
        {language}
        <Field name="email" label={text.staffEmailLabel} error={undefined}>
          <TextInput
            {...describe('email', undefined)}
            type="email"
            dir="ltr"
            autoComplete="username"
            maxLength={254}
            defaultValue={login?.email}
          />
        </Field>
        <Field name="password" label={text.passwordLabel} error={undefined}>
          <TextInput
            {...describe('password', undefined)}
            type="password"
            dir="ltr"
            autoComplete="current-password"
            maxLength={128}
          />
        </Field>
        <div role="alert">
          {!loggingIn && login && <p className={ERROR}>{text.loginErrors[login.error]}</p>}
        </div>
        <button type="submit" aria-disabled={pending || undefined} className={MAIN_BUTTON}>
          {loggingIn ? text.loggingIn : text.logInButton}
        </button>
      </form>

      <section
        aria-labelledby="look-around"
        className="border-plum/20 flex flex-col gap-3 border-t pt-6"
      >
        <h2 id="look-around" className="font-display text-2xl font-extrabold">
          {text.lookAroundTitle}
        </h2>
        <p>{text.lookAroundText}</p>
        <form
          action={demoAction}
          onSubmit={keepingInput((data) => {
            if (!pending) demoAction(data);
          })}
          className="flex flex-col gap-3"
        >
          {language}
          <div role="alert">
            {!openingDemo && demo && <p className={ERROR}>{text.loginErrors[demo.error]}</p>}
          </div>
          <button type="submit" aria-disabled={pending || undefined} className={SECOND_BUTTON}>
            {openingDemo ? text.openingDashboard : text.lookAround}
          </button>
        </form>
      </section>
    </>
  );
}
