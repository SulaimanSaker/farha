// States the browser tests cannot reach: no sample product is sold out or hidden.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Cart, CartLine, LineProblem } from '../../api/cart';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { toBoxView } from '../../cart/view';
import { AddToBox } from './add-to-box';
import { BoxLine } from './box-line';
import { GiftBox } from './gift-box';

const line: CartLine = {
  id: 1,
  slug: 'mug',
  sku: 'MUG-RED',
  name: 'Mug',
  variantName: 'Red',
  image: { path: '/images/mug.svg', alt: 'A mug' },
  priceFils: 65_00,
  wrap: { slug: 'ribbon-box', name: 'Ribbon box', priceFils: 25_00 },
  message: 'For you',
  quantity: 2,
  totalFils: 180_00,
  problem: null,
};

const box = (change: Partial<CartLine> = {}, locale: Locale = 'en') => {
  const items = [{ ...line, ...change }];
  const cart: Cart = { items, count: 2, totalFils: 180_00 };
  return renderToStaticMarkup(<GiftBox locale={locale} box={toBoxView(cart, locale)} />);
};

describe('a line of the gift box', () => {
  it('shows the gift, its wrap, its message and the totals', () => {
    const html = box();

    expect(html).toContain('href="/en/products/mug?variant=MUG-RED"');
    expect(html).toContain('Option: Red');
    expect(html).toContain('Wrap: Ribbon box (AED');
    expect(html).toMatch(/Line total: <bdi>AED\s180/);
    expect(html).toContain('<p dir="auto" class="wrap-anywhere">For you</p>');
  });

  it('shows a message as text, never as HTML', () => {
    expect(box({ message: '<img src=x onerror=alert(1)>' })).toContain(
      '&lt;img src=x onerror=alert(1)&gt;',
    );
  });

  it('leaves out what a gift does not have', () => {
    const html = box({ variantName: null, wrap: null, message: null });

    expect(html).not.toMatch(/Option:|Wrap:|Card message/);
  });

  it.each<LineProblem>(['SOLD_OUT', 'NOT_ENOUGH_STOCK', 'NOT_SOLD', 'WRAP_NOT_SOLD'])(
    'says in both languages why it cannot be ordered: %s',
    (problem) => {
      for (const locale of ['en', 'ar'] as const) {
        expect(box({ problem }, locale)).toContain(getDictionary(locale).lineProblems[problem]);
      }
    },
  );

  it('tells its buttons and quantity apart from another line of the same gift', () => {
    const html = box();
    const which = '<span class="sr-only">: Mug, Red, Ribbon box, For you</span>';

    expect(html).toContain(`Update${which}`);
    expect(html).toContain(`Remove${which}`);
    expect(html).toContain(`Quantity${which}`);
    expect(box({}, 'ar')).toContain(': Mug، Red، Ribbon box، For you');
  });

  // The box page offers no choice of wrap, so it must not ask for one.
  it('says what to do about a withdrawn wrap', () => {
    const [view] = toBoxView({ items: [line], count: 2, totalFils: 180_00 }, 'en').lines;
    if (!view) throw new Error('no line');
    const html = renderToStaticMarkup(
      <BoxLine
        locale="en"
        line={view}
        action={() => undefined}
        pending={false}
        error="WRAP_NOT_FOUND"
      />,
    );

    expect(html).toContain(getDictionary('en').lineProblems.WRAP_NOT_SOLD);
    expect(html).not.toContain('choose another');
  });

  it('does not link to a gift that is no longer sold', () => {
    expect(box({ problem: 'NOT_SOLD' })).not.toContain('/products/mug');
  });
});

describe('the add form', () => {
  const addForm = (inStock: boolean, wraps: [] | null = []) =>
    renderToStaticMarkup(
      <AddToBox
        locale="en"
        product="mug"
        sku="MUG-RED"
        inStock={inStock}
        wraps={wraps}
        cardTags={{ recipients: [], occasions: [] }}
      />,
    );

  it('cannot be sent for a sold out variant, and says why', () => {
    expect(addForm(false)).toMatch(/<button type="submit" disabled=""[^>]*>Sold out</);
    expect(addForm(true)).toMatch(/<button type="submit" class[^>]*>Add to gift box</);
  });

  // Without this, a chosen wrap that is withdrawn would leave no choice, and the next
  // press would add the gift unwrapped.
  it('requires a wrap choice, with "No wrap" chosen at first', () => {
    const html = addForm(true);

    expect(html).toMatch(/<input type="radio"[^>]*required=""/);
    expect(html).toMatch(/<input type="radio"[^>]*checked=""[^>]*value=""/);
  });

  it('still adds a gift when the wraps could not load', () => {
    const html = addForm(true, null);

    expect(html).toContain('Wrapping choices could not load.');
    expect(html).not.toContain('name="wrap"');
    expect(html).toContain('Add to gift box');
  });
});
