import { describe, expect, it } from 'vitest';
import {
  readDetails,
  readNewVariant,
  readStockChange,
  readVariantLook,
  renameFields,
} from './products-form';

function form(fields: Record<string, string | string[]>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    for (const one of [value].flat()) data.append(name, one);
  }
  return data;
}

const DETAILS = {
  nameEn: 'Mug',
  nameAr: 'كوب',
  descriptionEn: 'A mug.',
  descriptionAr: 'كوب.',
  price: '45.50',
  tags: ['occasion:eid', 'mood:cozy-night'],
};

describe('readDetails', () => {
  it('turns the price into fils and keeps every tag', () => {
    expect(readDetails(form(DETAILS))).toEqual({
      ok: true,
      value: {
        nameEn: 'Mug',
        nameAr: 'كوب',
        descriptionEn: 'A mug.',
        descriptionAr: 'كوب.',
        priceFils: 4550,
        tags: ['occasion:eid', 'mood:cozy-night'],
      },
    });
  });

  it('accepts a form with no tags', () => {
    const result = readDetails(form({ ...DETAILS, tags: [] }));

    expect(result.ok && result.value.tags).toEqual([]);
  });

  it.each(['', 'free', '1,5', '0', '-1', '1e2', '12.345'])(
    'refuses the price %j and names the field',
    (price) => {
      expect(readDetails(form({ ...DETAILS, price }))).toEqual({
        ok: false,
        error: 'PRICE_INVALID',
        fields: ['price'],
      });
    },
  );

  it('refuses a form that has no price at all', () => {
    const data = form(DETAILS);
    data.delete('price');
    expect(readDetails(data).ok).toBe(false);
  });
});

describe('readVariantLook and readNewVariant', () => {
  const VARIANT = {
    sku: 'MUG-BLUE',
    variantNameEn: 'Blue',
    variantNameAr: 'أزرق',
    colorHex: '#0000ff',
    stock: '12',
  };

  it('reads the names and the color', () => {
    expect(readVariantLook(form(VARIANT))).toEqual({
      nameEn: 'Blue',
      nameAr: 'أزرق',
      colorHex: '#0000ff',
    });
  });

  it('says there is no color when the box is ticked, whatever the picker holds', () => {
    expect(readVariantLook(form({ ...VARIANT, noColor: 'on' })).colorHex).toBeNull();
  });

  it('reads the SKU and the starting stock in any digits', () => {
    expect(readNewVariant(form(VARIANT))).toMatchObject({ ok: true, value: { stock: 12 } });
    expect(readNewVariant(form({ ...VARIANT, stock: '١٢' }))).toMatchObject({
      value: { stock: 12 },
    });
    expect(readNewVariant(form({ ...VARIANT, stock: '0' }))).toMatchObject({ value: { stock: 0 } });
  });

  it.each(['', '-1', '1.5', '100001', 'ten'])('refuses the starting stock %j', (stock) => {
    expect(readNewVariant(form({ ...VARIANT, stock }))).toEqual({
      ok: false,
      error: 'STOCK_INVALID',
      fields: ['stock'],
    });
  });
});

describe('readStockChange', () => {
  it('adds, or removes by the button that was pressed', () => {
    expect(readStockChange(form({ amount: '5', direction: 'add' }))).toEqual({
      ok: true,
      value: 5,
    });
    expect(readStockChange(form({ amount: '5', direction: 'remove' }))).toEqual({
      ok: true,
      value: -5,
    });
    // Enter in the box presses the first button, which adds.
    expect(readStockChange(form({ amount: '٣' }))).toEqual({ ok: true, value: 3 });
  });

  it.each(['', '0', '-3', '2.5', '100001', 'many'])('refuses the number %j', (amount) => {
    expect(readStockChange(form({ amount, direction: 'add' }))).toEqual({
      ok: false,
      error: 'AMOUNT_INVALID',
      fields: ['amount'],
    });
  });
});

describe('renameFields', () => {
  it("gives the API's names as the form calls them, and keeps the rest", () => {
    expect(renameFields(['priceFils', 'nameEn', 'tags'], { priceFils: 'price' })).toEqual([
      'price',
      'nameEn',
      'tags',
    ]);
  });
});
