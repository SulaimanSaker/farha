// Forgiving search: stored text and search words are simplified the same way, so that
// Arabic typed without its exact letters still matches.

// Vowel marks and other accents, invisible direction marks, and the elongation stroke.
const IGNORED = /[\p{Mn}\p{Cf}ـ]/gu;
// Includes control characters, which PostgreSQL does not accept in text.
const SEPARATORS = /[\s\p{Cc}]+/gu;

export function normalizeSearchText(text: string): string {
  return (
    text
      // Splits letters such as أ إ آ into a plain letter and a mark, removed next.
      .normalize('NFKD')
      .replace(IGNORED, '')
      .replaceAll('ى', 'ي')
      .replaceAll('ة', 'ه')
      // Persian and Urdu keyboards type these for ي and ك.
      .replaceAll('ی', 'ي')
      .replaceAll('ک', 'ك')
      .toLowerCase()
      .replace(SEPARATORS, ' ')
      .trim()
  );
}

// Punctuation around words. %, _ and \ are not here: they are searched for.
const BETWEEN_WORDS = /[ .,!?:;"“”«»()،؛؟]+/;
// "ال" means "the". Without it a word still matches the form that has it. Short words
// keep it, because what is left would match far too much.
const ARABIC_ARTICLE = /^ال(?=\p{Script=Arabic}{3})/u;

export function searchWords(query: string): string[] {
  const text = normalizeSearchText(query);
  const words = text.split(BETWEEN_WORDS).filter(Boolean);
  // A search made only of punctuation looks for exactly that, not for everything.
  if (words.length === 0) return text ? [text] : [];
  return words.map((word) => word.replace(ARABIC_ARTICLE, ''));
}

interface SearchableProduct {
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
}

export function buildSearchText(product: SearchableProduct): string {
  const { nameEn, nameAr, descriptionEn, descriptionAr } = product;
  return normalizeSearchText([nameEn, nameAr, descriptionEn, descriptionAr].join(' '));
}

/**
 * The search text after a change. A change made without loading the product's texts
 * keeps the stored value, which building from missing texts would wipe.
 */
export function refreshSearchText(product: SearchableProduct & { searchText: string }): string {
  const { nameEn, nameAr, descriptionEn, descriptionAr } = product;
  const loaded = [nameEn, nameAr, descriptionEn, descriptionAr].every((t) => t !== undefined);
  return loaded ? buildSearchText(product) : product.searchText;
}

/** Makes LIKE treat %, _ and \ in a search word as ordinary characters. */
export function escapeLike(word: string): string {
  return word.replace(/[\\%_]/g, '\\$&');
}
