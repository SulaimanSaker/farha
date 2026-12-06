import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { AdminProduct, AdminProductList } from '../../../api/admin-products';
import type { Tags } from '../../../api/catalog';
import { getDictionary } from '../../../i18n/dictionaries';
import { CreateProductForm } from './create-product-form';
import { ProductDetail } from './product-detail';
import { ProductList } from './product-list';

// The forms call server actions, which the page tests do not run.
vi.mock('../../../admin/products-actions', () => {
  const nothing = async () => null;
  return {
    createProduct: nothing,
    saveDetails: nothing,
    setVisibility: nothing,
    addVariant: nothing,
    saveVariant: nothing,
    changeStock: nothing,
  };
});

const tags: Tags = {
  recipient: [{ slug: 'mom', name: 'Mom' }],
  occasion: [
    { slug: 'eid', name: 'Eid' },
    { slug: 'wedding', name: 'Wedding' },
  ],
  mood: [{ slug: 'cozy-night', name: 'Cozy night' }],
};

const product: AdminProduct = {
  slug: 'hand-painted-mug',
  nameEn: 'Hand-painted mug',
  nameAr: 'كوب مرسوم',
  descriptionEn: 'A <b>big</b> mug.',
  descriptionAr: 'كوب كبير.',
  priceFils: 45_50,
  visible: false,
  updatedAt: '2026-12-06T10:00:00.000Z',
  tags: ['occasion:eid'],
  variants: [
    { sku: 'MUG-BLUE', nameEn: 'Blue', nameAr: 'أزرق', colorHex: '#0000ff', stock: 12 },
    { sku: 'MUG-PLAIN', nameEn: 'Plain', nameAr: 'سادة', colorHex: null, stock: 3 },
  ],
  image: null,
  stock: 'low',
};

const detail = (
  change: Partial<AdminProduct> = {},
  canChange = true,
  locale: 'en' | 'ar' = 'en',
  added = false,
) =>
  renderToStaticMarkup(
    <ProductDetail
      locale={locale}
      product={{ ...product, ...change }}
      tags={tags}
      canChange={canChange}
      added={added}
    />,
  );

/** The checkbox of one tag, as written in the page. */
const tagInput = (html: string, value: string) =>
  html.match(new RegExp('<input[^>]*name="tags"[^>]*value="' + value + '"[^>]*>'))?.[0] ?? '';

const hasButton = (html: string) => html.includes('<button type="submit"');

describe('one product', () => {
  it('has a form for the details, the visibility, each variant, its stock and a new variant', () => {
    const html = detail();

    expect(html).toContain('value="Hand-painted mug"');
    expect(html).toContain('value="كوب مرسوم"');
    expect(html).toContain('value="45.50"');
    expect(html).toContain('Save details');
    expect(html).toContain('Show in the shop');
    expect(html).toContain('MUG-BLUE');
    expect(html).toContain('MUG-PLAIN');
    expect(html).toContain('Save variant');
    expect(html).toContain('Add a variant');
    // Not the SKU's own field: it never changes.
    expect(html.match(/name="sku"/g)).toHaveLength(2 /* the stock and look forms */ * 2 + 1);
  });

  it('sends the time of the page it shows, and the address, with the details', () => {
    const html = detail();

    expect(html).toContain('name="basedOn" value="2026-12-06T10:00:00.000Z"');
    expect(html).toContain('name="slug" value="hand-painted-mug"');
  });

  it('offers adding and removing a number, never a field for a new total', () => {
    const html = detail();

    expect(html.match(/value="add"[^>]*name="direction"/g)).toHaveLength(2);
    expect(html.match(/value="remove"[^>]*name="direction"/g)).toHaveLength(2);
    // Each variant has a number to add or remove. The only field called stock is the one
    // for the stock a new variant starts with.
    expect(html.match(/name="amount"/g)).toHaveLength(2);
    expect(html.match(/name="stock"/g)).toHaveLength(1);
    expect(html).toContain('In stock now: 12');
    expect(html).toContain('Stock held for unpaid orders is already taken out');
  });

  it('ticks the tags it has, and the color it has', () => {
    const html = detail();

    expect(tagInput(html, 'occasion:eid')).toContain('checked');
    expect(tagInput(html, 'occasion:wedding')).not.toContain('checked');
    expect(html).toContain('value="#0000ff"');
    // A variant with no color has its box ticked.
    expect(html).toMatch(/name="noColor" checked=""/);
  });

  it('says a shown product can be hidden, and a hidden one can be shown', () => {
    expect(detail({ visible: true })).toContain('Hide from the shop');
    expect(detail({ visible: true })).toContain('Shown in the shop');
    expect(detail({ visible: false })).toContain('Hidden from the shop');
  });

  it('gives every field its own id, so that labels find the right one', () => {
    const ids = [...detail().matchAll(/ id="([^"]+)"/g)].map((match) => match[1]);

    expect(new Set(ids).size).toBe(ids.length);
  });

  it('shows text as text, never as markup', () => {
    const html = detail();

    expect(html).toContain('&lt;b&gt;big&lt;/b&gt;');
    expect(html).not.toContain('<b>big');
  });

  it('says a new product is hidden until it is shown', () => {
    expect(detail({}, true, 'en', true)).toContain('Added. It is hidden until you show it.');
    expect(detail()).not.toContain('Added. It is hidden');
  });

  it('hides the form to add a variant at 12 variants', () => {
    const variants = Array.from({ length: 12 }, (_, index) => ({
      sku: `MUG-${index}`,
      nameEn: 'V',
      nameAr: 'خ',
      colorHex: null,
      stock: 1,
    }));

    expect(detail({ variants })).not.toContain('Add a variant');
    expect(detail({ variants: variants.slice(0, 11) })).toContain('Add a variant');
  });

  it('gives the demo the facts and a note, and no button', () => {
    const html = detail({}, false);

    expect(hasButton(html)).toBe(false);
    expect(html).not.toContain('<form');
    expect(html).toContain('Changing products is turned off in the demo.');
    expect(html).toContain('Hand-painted mug');
    expect(html).toContain('MUG-BLUE');
    expect(html).toContain('In stock now: 12');
  });

  it('is written from the Arabic dictionary in Arabic', () => {
    const html = detail({}, true, 'ar');
    const text = getDictionary('ar');

    expect(html).toContain(text.saveDetailsButton);
    expect(html).toContain(text.showButton);
    expect(html).toContain(text.addVariantTitle);
    expect(html).not.toContain('Save details');
    // The English fields stay left to right, and the Arabic ones right to left.
    expect(html).toMatch(
      /dir="ltr"[^>]*value="Hand-painted mug"|value="Hand-painted mug"[^>]*dir="ltr"/,
    );
    expect(html).toMatch(/dir="rtl"[^>]*value="كوب مرسوم"|value="كوب مرسوم"[^>]*dir="rtl"/);
  });
});

describe('the form for a new product', () => {
  const html = renderToStaticMarkup(<CreateProductForm locale="en" tags={tags} />);

  it('asks for the details and a first variant, with its SKU and starting stock', () => {
    for (const name of [
      'nameEn',
      'nameAr',
      'descriptionEn',
      'descriptionAr',
      'price',
      'sku',
      'variantNameEn',
      'variantNameAr',
      'stock',
    ]) {
      expect(html, name).toContain(`name="${name}"`);
    }
    expect(html).toContain('Add product');
    expect(html).toContain('A new product is hidden until you show it.');
  });

  it('offers every tag, none chosen', () => {
    expect(html.match(/name="tags"/g)).toHaveLength(4);
    expect(html).not.toMatch(/name="tags"[^>]*checked/);
  });

  it('asks for a price in AED with a hint for how to type it', () => {
    expect(html).toContain('Price (AED)');
    expect(html).toContain('Use digits and a dot, for example 45 or 45.50.');
    expect(html).toMatch(/inputMode="decimal"|inputmode="decimal"/i);
  });
});

const list: AdminProductList = {
  items: [
    {
      slug: 'hand-painted-mug',
      name: 'Hand-painted mug',
      priceFils: 45_50,
      visible: true,
      image: { path: '/images/products/hand-painted-mug.svg', alt: 'A mug' },
      variantCount: 2,
      stock: null,
    },
    {
      slug: 'new-gift',
      name: 'New gift',
      priceFils: 90_00,
      visible: false,
      image: null,
      variantCount: 1,
      stock: 'sold_out',
    },
  ],
  total: 45,
  page: 2,
  pageSize: 20,
};

const listing = (
  query: { status?: 'shown' | 'hidden'; search: string; page: number } = { search: '', page: 2 },
  change: Partial<AdminProductList> = {},
  canChange = true,
  locale: 'en' | 'ar' = 'en',
) =>
  renderToStaticMarkup(
    <ProductList
      locale={locale}
      list={{ ...list, ...change }}
      query={query}
      canChange={canChange}
    />,
  );

describe('the product list', () => {
  it('links each product, with its state and stock in words', () => {
    const html = listing();

    expect(html).toContain('href="/en/admin/products/hand-painted-mug"');
    expect(html).toContain('href="/en/admin/products/new-gift"');
    expect(html).toContain('Shown in the shop');
    expect(html).toContain('Hidden from the shop');
    expect(html).toContain('Sold out');
    expect(html).toContain('2 variants');
    expect(html).toContain('1 variant');
    expect(html).toContain('45 products');
  });

  it('shows a plain square for a product with no picture, and no text from it', () => {
    const html = listing();

    expect(html.match(/<img/g)).toHaveLength(1);
    expect(html).toMatch(/aria-hidden="true"[^>]*>N<\/div>/);
  });

  it('filters and searches with links and a form that read, so no JavaScript is needed', () => {
    const html = listing({ status: 'shown', search: 'mug', page: 2 });

    expect(html).toContain('href="/en/admin/products?status=hidden&amp;search=mug"');
    const form = html.match(/<form[^>]*role="search"[^>]*>/)?.[0] ?? '';
    expect(form).toContain('action="/en/admin/products"');
    expect(form).toContain('method="get"');
    expect(html).toContain('<input type="hidden" name="status" value="shown"/>');
    expect(html).toContain('value="mug"');
    expect(html).toMatch(/aria-current="page"[^>]*>(<span[^>]*>)?Shown/);
  });

  it('pages 20 at a time, keeping the filter and the search', () => {
    const html = listing({ status: 'hidden', search: 'ab', page: 2 });

    expect(html).toContain('Page 2 of 3');
    expect(html).toContain('href="/en/admin/products?status=hidden&amp;search=ab"');
    expect(html).toContain('href="/en/admin/products?status=hidden&amp;search=ab&amp;page=3"');
  });

  it('offers adding a product to who can change, and not to the demo', () => {
    expect(listing()).toContain('href="/en/admin/products/new"');
    expect(listing({ search: '', page: 2 }, {}, false)).not.toContain(
      'href="/en/admin/products/new"',
    );
  });

  it('says there are no products, or none that match', () => {
    const none = { items: [], total: 0 };
    expect(listing({ search: '', page: 1 }, none)).toContain('There are no products yet.');
    expect(listing({ search: 'zz', page: 1 }, none)).toContain('No products match.');
  });

  it('says so when the page asked for is past the last one, though there are products', () => {
    const html = listing({ search: '', page: 9999 }, { items: [], page: 9999 });

    expect(html).toContain('There are no products on this page.');
    expect(html).not.toContain('There are no products yet.');
    expect(html).not.toContain('No products match.');
  });

  it('is in Arabic, with Arabic words for filters and counts', () => {
    const html = listing({ search: '', page: 2 }, {}, true, 'ar');
    const text = getDictionary('ar');

    expect(html).toContain(text.productsFilterShown);
    expect(html).toContain('href="/ar/admin/products/hand-painted-mug"');
    expect(html).toContain('45 منتج');
  });
});
