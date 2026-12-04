'use client';

import { useLinkStatus } from 'next/link';
import type { ReactNode } from 'react';

/** Fades the text of the link that was followed while its page loads. */
export function LinkPending({ children }: { children: ReactNode }) {
  const { pending } = useLinkStatus();

  // The fade stays for people who asked for less movement; only the pulse goes.
  return (
    <span className={pending ? 'opacity-60 motion-safe:animate-pulse' : undefined}>{children}</span>
  );
}
