// The address of a product, made once from its English name.

/**
 * Lower case letters and digits with single dashes between. Accents are dropped, and a
 * name with no letter or digit of the Latin alphabet gives an empty text.
 */
export function slugify(name: string): string {
  return name
    .normalize('NFKD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
