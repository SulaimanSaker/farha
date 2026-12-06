// What `DEMO` sees of a name or an email: the first letter, and a fixed mark, so that
// neither the rest nor the length is shown.
const MARK = '•••';
const segmenter = new Intl.Segmenter();
// Invisible characters, such as the marks of right-to-left text, are not "the first letter".
const NOT_A_LETTER = /^[\p{Cf}\s]+/u;

/** Cuts at a character as a reader sees it, so that Arabic and emoji are not split. */
export function maskText(text: string): string {
  const first = segmenter.segment(text.replace(NOT_A_LETTER, ''))[Symbol.iterator]().next();
  return `${first.done ? '' : first.value.segment}${MARK}`;
}

/** Absent stays absent: an erased order has nothing to mask. */
export const maskOptional = (text: string | null | undefined): string | null =>
  text == null ? null : maskText(text);
