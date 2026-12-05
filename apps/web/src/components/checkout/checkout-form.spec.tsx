// States the browser tests cannot easily reach.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { CartLine, LineProblem } from '../../api/cart';
import { toBoxView } from '../../cart/view';
import { getDictionary } from '../../i18n/dictionaries';
import { GiftBox } from '../cart/gift-box';
import { CheckoutForm } from './checkout-form';

const line: CartLine = {
  id: 1,
  slug: 'mug',
  sku: 'MUG-RED',
  name: 'Mug',
  variantName: null,
  image: null,
  priceFils: 65_00,
  wrap: null,
  message: null,
  quantity: 1,
  totalFils: 65_00,
  problem: null,
};

const box = (problem: LineProblem | null = null) =>
  toBoxView({ items: [{ ...line, problem }], count: 1, totalFils: 65_00 }, 'en');

const text = getDictionary('en');

describe('the way to checkout', () => {
  it('is offered when every line can be ordered', () => {
    const html = renderToStaticMarkup(<GiftBox locale="en" box={box()} />);

    expect(html).toContain('href="/en/checkout"');
    expect(html).not.toContain(text.fixBeforeCheckout);
  });

  it('is not offered while a line cannot be ordered', () => {
    const html = renderToStaticMarkup(<GiftBox locale="en" box={box('SOLD_OUT')} />);

    expect(html).not.toContain('href="/en/checkout"');
    expect(html).toContain(text.fixBeforeCheckout);
  });
});

describe('the checkout form', () => {
  const html = (problem: LineProblem | null = null) =>
    renderToStaticMarkup(<CheckoutForm locale="en" box={box(problem)} />);

  it('warns of a line that cannot be ordered', () => {
    expect(html('SOLD_OUT')).toContain(text.fixBeforeCheckout);
    expect(html()).not.toContain(text.fixBeforeCheckout);
  });

  it('asks the browser to fill in none of the fields', () => {
    const controls = html().match(/<(input(?![^>]*type="hidden")|select|textarea)[^>]*>/g) ?? [];

    expect(controls).toHaveLength(5);
    for (const control of controls) expect(control).toContain('autoComplete="off"');
  });

  it('lets names and addresses run in their own direction', () => {
    const tags = html().match(/<(input|textarea)[^>]*>/g) ?? [];
    for (const id of ['senderName', 'recipientName', 'address']) {
      expect(tags.find((tag) => tag.includes(`id="${id}"`))).toContain('dir="auto"');
    }
  });
});

describe('an empty box', () => {
  const empty = toBoxView({ items: [], count: 0, totalFils: 0 }, 'en');
  const pages = (lastOrder?: string) => [
    renderToStaticMarkup(<GiftBox locale="en" box={empty} lastOrder={lastOrder} />),
    renderToStaticMarkup(<CheckoutForm locale="en" box={empty} lastOrder={lastOrder} />),
  ];

  it('offers the last order, on the gift box and at checkout', () => {
    for (const html of pages('FR-0123456789')) {
      expect(html).toContain('href="/en/orders/FR-0123456789"');
      expect(html).toContain(text.lastOrder);
    }
  });

  it('offers nothing without one', () => {
    for (const html of pages()) expect(html).not.toContain(text.lastOrder);
  });
});
