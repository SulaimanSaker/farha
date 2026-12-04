import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Variant } from '../../api/catalog';
import { getDictionary } from '../../i18n/dictionaries';
import { AvailabilityStatus } from './availability-status';
import { VariantPicker } from './variant-picker';

const red: Variant = {
  sku: 'MUG-RED',
  name: 'Red',
  colorHex: '#FF5A5F',
  inStock: true,
  lowStock: false,
};
const plain: Variant = { ...red, sku: 'MUG-STD', name: 'Standard', colorHex: null, inStock: false };

const picker = (chosen: Variant, locale: 'en' | 'ar' = 'en') =>
  renderToStaticMarkup(
    <VariantPicker
      locale={locale}
      slug="mug"
      variants={[red, plain]}
      chosen={chosen}
      text={getDictionary(locale)}
    />,
  );

/** The link of one variant. */
const link = (html: string, sku: string) =>
  html.split('</a>').find((part) => part.includes(`variant=${sku}`)) ?? '';

// No sample product is sold out, so the browser tests cannot show these.
describe('a sold out variant', () => {
  it('is struck through and says so to screen readers', () => {
    const html = picker(red);

    expect(link(html, 'MUG-STD')).toContain('line-through');
    expect(link(html, 'MUG-STD')).toContain(', sold out');
    expect(link(html, 'MUG-RED')).not.toMatch(/line-through|sold out/);
  });

  it('is said with an Arabic comma in Arabic', () => {
    expect(picker(red, 'ar')).toContain('، نفدت الكمية');
  });
});

describe('the variant choice', () => {
  it('marks the chosen one for sight and for screen readers', () => {
    const chosen = link(picker(red), 'MUG-RED');

    expect(chosen).toContain('aria-current="true"');
    expect(chosen).toContain('✓');
    expect(link(picker(red), 'MUG-STD')).not.toContain('✓');
  });

  it('shows a color only for a variant that has one', () => {
    expect(link(picker(red), 'MUG-RED')).toContain('background-color:#FF5A5F');
    expect(link(picker(red), 'MUG-STD')).not.toContain('rounded-full border"');
  });
});

describe('availability', () => {
  const status = (variant: Variant, name?: string) =>
    renderToStaticMarkup(
      <AvailabilityStatus variant={variant} name={name} text={getDictionary('en')} />,
    );

  it.each([
    [red, 'In stock'],
    [{ ...red, lowStock: true }, 'Only a few left'],
    [plain, 'Sold out'],
  ])('is announced', (variant, words) => {
    expect(status(variant)).toContain('role="status"');
    expect(status(variant)).toContain(`>${words}<`);
  });

  // So that screen readers hear something when the choice changes.
  it('names the chosen variant', () => {
    expect(status(red, 'Red')).toContain('Red: ');
  });
});
