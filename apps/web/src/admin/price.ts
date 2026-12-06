// A price typed in AED, turned into whole fils with text and integer arithmetic only.
// A floating-point number would turn 0.29 into 28.999999999999996 fils.

// The same limits as the API's.
export const MAX_PRICE_FILS = 100_000_000;

const ARABIC_INDIC_ZERO = 0x0660;
const EXTENDED_ARABIC_INDIC_ZERO = 0x06f0;

/** Digits written in Arabic or Persian become ordinary digits, and the Arabic decimal mark a dot. */
export function toPlainDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - ARABIC_INDIC_ZERO))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - EXTENDED_ARABIC_INDIC_ZERO))
    .replace(/٫/g, '.');
}

// Up to 7 digits, so that the sum stays a safe integer; at most two decimals.
const PRICE = /^(\d{1,7})(?:\.(\d{1,2}))?$/;

/** Whole fils, or null when the text is not a price that may be saved. */
export function parsePriceFils(text: string): number | null {
  const match = PRICE.exec(toPlainDigits(text.trim()));
  if (!match) return null;
  const [, dirhams = '', decimals = ''] = match;
  const fils = Number(dirhams) * 100 + Number(decimals.padEnd(2, '0'));
  return fils >= 1 && fils <= MAX_PRICE_FILS ? fils : null;
}

/** A saved price as it is typed again: plain digits, and decimals only when there are some. */
export function priceInputValue(fils: number): string {
  const dirhams = Math.floor(fils / 100);
  const remainder = fils % 100;
  return remainder === 0 ? String(dirhams) : `${dirhams}.${String(remainder).padStart(2, '0')}`;
}

/** A whole number of 0 to `max`, typed in any digits, or null. */
export function parseWholeNumber(text: string, max: number): number | null {
  const plain = toPlainDigits(text.trim());
  if (!/^\d{1,7}$/.test(plain)) return null;
  const value = Number(plain);
  return value <= max ? value : null;
}
