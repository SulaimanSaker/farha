'use client';

import { useEffect, useRef } from 'react';

/**
 * How many gifts match, announced when it changes. When the link that was pressed is
 * gone from the new results, such as "Next" on the last page, the keyboard focus moves
 * here instead of falling back to the top of the page.
 */
export function ResultCount({ text, address }: { text: string; address: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const previous = useRef(address);

  useEffect(() => {
    if (previous.current === address) return;
    previous.current = address;
    if (document.activeElement === document.body) ref.current?.focus({ preventScroll: true });
  }, [address]);

  return (
    <p ref={ref} role="status" tabIndex={-1} className="font-bold">
      {text}
    </p>
  );
}
