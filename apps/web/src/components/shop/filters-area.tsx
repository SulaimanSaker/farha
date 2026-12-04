'use client';

import { createContext, type ReactNode, useContext, useState } from 'react';
import { PHONE_ONLY_BUTTON } from './collapsible';

const Filters = createContext({ open: false, toggle: () => {} });

/** Holds whether a phone shows all the filters. It stays so while filters are chosen. */
export function FiltersArea({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <section
      aria-label={label}
      data-open={open}
      // The browser cannot point at a mistake in a hidden field, so show it.
      onInvalidCapture={() => setOpen(true)}
      className="group/filters flex flex-col gap-5"
    >
      <Filters value={{ open, toggle: () => setOpen((was) => !was) }}>{children}</Filters>
    </section>
  );
}

export function FiltersButton({ label }: { label: string }) {
  const { open, toggle } = useContext(Filters);

  return (
    <button
      type="button"
      aria-expanded={open}
      onClick={toggle}
      className={`${PHONE_ONLY_BUTTON} border-plum col-span-2 min-h-11 cursor-pointer rounded-full border-2 font-bold`}
    >
      {label}
    </button>
  );
}
