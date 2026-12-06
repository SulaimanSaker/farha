'use client';

import { useActionState } from 'react';
import { logOut } from '../../admin/actions';
import { keepingInput } from '../../cart/submit';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { ERROR, SECOND_BUTTON } from '../cart/styles';

export function LogoutButton({ locale }: { locale: Locale }) {
  const text = getDictionary(locale);
  const [state, action, pending] = useActionState(logOut, null);

  return (
    <form
      action={action}
      onSubmit={keepingInput((data) => {
        if (!pending) action(data);
      })}
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="lang" value={locale} />
      <button type="submit" aria-disabled={pending || undefined} className={SECOND_BUTTON}>
        {pending ? text.loggingOut : text.logOut}
      </button>
      <div role="alert">{!pending && state && <p className={ERROR}>{text.logOutFailed}</p>}</div>
    </form>
  );
}
