'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, type ReactNode, useTransition } from 'react';
import type { Locale } from '../../i18n/config';
import { parseShopQuery, shopHref } from '../../shop/query';

/**
 * A plain GET form, so it works without JavaScript. With it, the form goes straight to
 * the tidy address: submitting empty fields would end in a server redirect, which draws
 * the whole page again and loses the keyboard focus.
 */
export function ShopForm({
  locale,
  submitLabel,
  pendingLabel,
  className,
  children,
}: {
  locale: Locale;
  submitLabel: string;
  pendingLabel: string;
  className: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const raw = Object.fromEntries(
      [...new Set(data.keys())].map((name) => [name, data.getAll(name).map(String)]),
    );
    startTransition(() => {
      router.push(shopHref(locale, parseShopQuery(raw)), { scroll: false });
    });
  }

  return (
    <form action={`/${locale}/shop`} onSubmit={submit} role="search" className={className}>
      {children}
      <div className="col-span-2 flex flex-col lg:col-span-1">
        <button
          type="submit"
          className="bg-grape min-h-11 cursor-pointer rounded-full px-8 font-bold text-white"
        >
          {pending ? pendingLabel : submitLabel}
        </button>
        {/* Says the same to screen readers, whose focus may be in a field. */}
        <span aria-live="polite" className="sr-only">
          {pending ? pendingLabel : ''}
        </span>
      </div>
    </form>
  );
}
