import type { Variant } from '../../api/catalog';
import type { Dictionary } from '../../i18n/dictionaries/en';
import { availability } from '../../product/variants';

const STATES = {
  inStock: { label: 'inStock', color: 'bg-mint' },
  lowStock: { label: 'lowStock', color: 'bg-sunny' },
  soldOut: { label: 'soldOut', color: 'bg-coral' },
} as const;

/**
 * Whether the chosen variant can be bought. It stays on the page while variants change,
 * so a screen reader announces each choice: the name is there for it, because variants
 * often share the same words.
 */
export function AvailabilityStatus({
  variant,
  name,
  text,
}: {
  variant: Variant | undefined;
  /** The variant's name, when there is a choice. */
  name?: string;
  text: Dictionary;
}) {
  const state = STATES[variant ? availability(variant) : 'soldOut'];

  return (
    <p role="status">
      {name && <span className="sr-only">{name}: </span>}
      <span className={`${state.color} inline-block rounded-full px-4 py-1 font-bold`}>
        {text[state.label]}
      </span>
    </p>
  );
}
