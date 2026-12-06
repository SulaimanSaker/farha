// What the product forms send, read and checked before it goes to the API. The API checks
// everything again: this only gives an answer in the person's own words, and turns a typed
// price into fils. Server only, and not a "use server" file.
import { formField } from '../cart/form-request';
import { MAX_STOCK_PER_VARIANT } from './products-limits';
import { parsePriceFils, parseWholeNumber } from './price';
import type { ProductError } from './products-state';

export type Parsed<Value> =
  { ok: true; value: Value } | { ok: false; error: ProductError; fields: string[] };

const refuse = (error: ProductError, field: string): Parsed<never> => ({
  ok: false,
  error,
  fields: [field],
});

export interface DetailsBody {
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  priceFils: number;
  tags: string[];
}

export function readDetails(form: FormData): Parsed<DetailsBody> {
  const priceFils = parsePriceFils(formField(form, 'price'));
  if (priceFils === null) return refuse('PRICE_INVALID', 'price');
  return {
    ok: true,
    value: {
      nameEn: formField(form, 'nameEn'),
      nameAr: formField(form, 'nameAr'),
      descriptionEn: formField(form, 'descriptionEn'),
      descriptionAr: formField(form, 'descriptionAr'),
      priceFils,
      tags: form.getAll('tags').filter((tag): tag is string => typeof tag === 'string'),
    },
  };
}

export interface VariantLook {
  nameEn: string;
  nameAr: string;
  /** `#rrggbb`, or null for no color. */
  colorHex: string | null;
}

/** The color picker always has a value, so a box says that there is none. */
export function readVariantLook(form: FormData): VariantLook {
  return {
    nameEn: formField(form, 'variantNameEn'),
    nameAr: formField(form, 'variantNameAr'),
    colorHex: formField(form, 'noColor') ? null : formField(form, 'colorHex'),
  };
}

export interface NewVariant extends VariantLook {
  sku: string;
  stock: number;
}

export function readNewVariant(form: FormData): Parsed<NewVariant> {
  const stock = parseWholeNumber(formField(form, 'stock'), MAX_STOCK_PER_VARIANT);
  if (stock === null) return refuse('STOCK_INVALID', 'stock');
  return { ok: true, value: { sku: formField(form, 'sku'), ...readVariantLook(form), stock } };
}

/** The number typed, with the sign of the button that was pressed. */
export function readStockChange(form: FormData): Parsed<number> {
  const amount = parseWholeNumber(formField(form, 'amount'), MAX_STOCK_PER_VARIANT);
  if (amount === null || amount === 0) return refuse('AMOUNT_INVALID', 'amount');
  return { ok: true, value: formField(form, 'direction') === 'remove' ? -amount : amount };
}

/** The API's names for fields, as the form calls them. */
export function renameFields(fields: string[], names: Record<string, string>): string[] {
  return fields.map((field) => names[field] ?? field);
}
