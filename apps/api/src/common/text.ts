// Free text from visitors: card messages, names and addresses.
import { Transform, type TransformFnParams } from 'class-transformer';
import { ValidateBy } from 'class-validator';

const LINE_BREAKS_AND_TABS = /[\t\n\v\f\r\u0085\u2028\u2029]+/g;
// Other control characters, and halves of broken characters.
const UNPRINTABLE = /[\p{Cc}\p{Cs}]/gu;
// Invisible formatting characters stay inside a text, because emoji and Arabic use them,
// but a text of nothing else is empty.
const NOTHING_TO_SEE = /^[\p{Cf}\s]*$/u;

/**
 * Text as it is stored: one line of printable characters, or null when nothing is left.
 * It stays plain text, so whatever shows it must not treat it as HTML.
 */
export function cleanLine(text: string): string | null {
  const cleaned = text.replace(LINE_BREAKS_AND_TABS, ' ').replace(UNPRINTABLE, '').trim();
  return NOTHING_TO_SEE.test(cleaned) ? null : cleaned;
}

/** Counted as the database counts, where an emoji is not two characters. */
export const countCharacters = (text: string): number => [...text].length;

/** Applies `cleanLine` before the field is checked. */
export const CleanLine = () =>
  Transform(({ value }: TransformFnParams): unknown =>
    typeof value === 'string' ? cleanLine(value) : value,
  );

/** The field must be text of at most `max` characters. */
export const IsTextAtMost = (max: number) =>
  ValidateBy({
    name: 'isTextAtMost',
    validator: {
      validate: (value) => typeof value === 'string' && countCharacters(value) <= max,
      defaultMessage: (arguments_) =>
        `${arguments_?.property} must be text of at most ${max} characters`,
    },
  });
