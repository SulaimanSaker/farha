'use client';

// Form fields that show what the address says whenever it changes, for example after the
// back button or "Clear all". The value is changed in place: replacing the field would
// take the keyboard focus away from it.
import { type ComponentProps, type RefObject, useEffect, useRef } from 'react';

function useFollowing<Field extends HTMLInputElement | HTMLSelectElement>(
  value: string,
  address: string,
): RefObject<Field | null> {
  const ref = useRef<Field>(null);
  const previous = useRef(address);

  // Only on a change of address, so that text typed while the page was first loading is
  // not wiped. Anything changed but never submitted is dropped with the old results.
  useEffect(() => {
    if (previous.current === address) return;
    previous.current = address;
    if (ref.current) ref.current.value = value;
  }, [address, value]);

  return ref;
}

type Props<Tag extends 'input' | 'select'> = Omit<
  ComponentProps<Tag>,
  'value' | 'defaultValue' | 'ref'
> & { value: string; address: string };

export function SyncedInput({ value, address, ...props }: Props<'input'>) {
  const ref = useFollowing<HTMLInputElement>(value, address);
  return <input {...props} ref={ref} defaultValue={value} />;
}

export function SyncedSelect({ value, address, ...props }: Props<'select'>) {
  const ref = useFollowing<HTMLSelectElement>(value, address);
  return <select {...props} ref={ref} defaultValue={value} />;
}
