const LINE_BREAKS_AND_TABS = /[\t\n\v\f\r\u0085\u2028\u2029]+/g;
// Other control characters, and halves of broken characters.
const UNPRINTABLE = /[\p{Cc}\p{Cs}]/gu;
// Invisible formatting characters stay inside a message, because emoji and Arabic use
// them, but a message of nothing else is empty.
const NOTHING_TO_SEE = /^[\p{Cf}\s]*$/u;

/**
 * A card message as it is stored: one line of printable text, or null when nothing is
 * left. It stays plain text, so whatever shows it must not treat it as HTML.
 */
export function cleanCardMessage(text: string): string | null {
  const cleaned = text.replace(LINE_BREAKS_AND_TABS, ' ').replace(UNPRINTABLE, '').trim();
  return NOTHING_TO_SEE.test(cleaned) ? null : cleaned;
}

/** Counted as the database counts, where an emoji is not two characters. */
export const countCharacters = (text: string): number => [...text].length;
