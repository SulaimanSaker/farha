import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { getDictionary } from '../../i18n/dictionaries';
import { ProductCard } from './product-card';

const product = {
  slug: 'mug',
  name: 'Mug',
  priceFils: 6500,
  image: { path: '/images/products/mug.svg', alt: 'Illustration of a mug' },
  inStock: true,
};

const render = (changes: Partial<typeof product>) =>
  renderToStaticMarkup(
    <ProductCard product={{ ...product, ...changes }} locale="en" text={getDictionary('en')} />,
  );

describe('product card', () => {
  it('shows the picture, name and price', () => {
    const html = render({});

    expect(html).toContain('alt="Illustration of a mug"');
    const heading = /<h2[^>]*>(.*?)<\/h2>/.exec(html)?.[1];
    expect(heading).toContain('href="/en/products/mug"');
    expect(heading).toContain('>Mug<');
    expect(html).toContain('65');
  });

  // No sample product is sold out, so the browser tests cannot show this.
  it('says "Sold out" only for a product with no stock', () => {
    expect(render({ inStock: false })).toContain('Sold out');
    expect(render({ inStock: true })).not.toContain('Sold out');
  });
});
