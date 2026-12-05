import type { ReactNode } from 'react';
import { MAX_QUANTITY } from '../../cart/state';
import { SyncedSelect } from '../shop/synced-fields';
import { FIELD } from './styles';

/**
 * A list rather than a number field, so that no other value can be entered. It follows
 * `value` when that changes, without losing the keyboard focus.
 */
export function QuantitySelect({
  label,
  hint,
  value,
}: {
  label: string;
  /** More of the label, for screen readers. */
  hint?: ReactNode;
  value: number;
}) {
  return (
    <label className="flex items-center gap-2 font-bold">
      <span>
        {label}
        {hint}
      </span>
      <SyncedSelect
        name="quantity"
        value={String(value)}
        address={String(value)}
        className={`${FIELD} font-normal`}
      >
        {Array.from({ length: MAX_QUANTITY }, (_unused, index) => (
          <option key={index + 1} value={index + 1}>
            {index + 1}
          </option>
        ))}
      </SyncedSelect>
    </label>
  );
}
