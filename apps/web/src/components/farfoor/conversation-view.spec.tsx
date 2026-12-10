// What the Farfoor page shows, from states the browser tests cannot all reach.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Said } from '../../farfoor/state';
import { NOTHING_TYPED } from '../../farfoor/state';
import type { Locale } from '../../i18n/config';
import { getDictionary } from '../../i18n/dictionaries';
import { ConversationView } from './conversation-view';
import { QuickChoices } from './quick-choices';

const mug = {
  slug: 'hand-painted-mug',
  name: 'Hand-painted mug',
  priceFils: 65_00,
  image: null,
  inStock: true,
};

const show = (conversation: Said[], thinking = false, locale: Locale = 'en') =>
  renderToStaticMarkup(
    <ConversationView
      conversation={conversation}
      thinking={thinking}
      locale={locale}
      text={getDictionary(locale)}
    />,
  );

describe('the conversation', () => {
  it('greets the shopper before anything is said', () => {
    const html = show([]);

    expect(html).toContain(getDictionary('en').farfoorIntro.replaceAll("'", '&#x27;'));
    expect(html).not.toContain('<ol');
  });

  it('says who said what, and links each gift to its page', () => {
    const html = show([
      { from: 'shopper', text: 'For my sister', gifts: [] },
      { from: 'farfoor', text: 'This one.', gifts: [mug] },
    ]);

    expect(html).toContain('You: </span><span dir="auto">For my sister');
    expect(html).toContain('Farfoor: </span><span dir="auto">This one.');
    expect(html).toContain('href="/en/products/hand-painted-mug"');
    expect(html).toMatch(/AED\s65/);
    expect(html).toContain('aria-label="Gifts Farfoor suggests"');
  });

  it('shows the model’s words as text, never as HTML', () => {
    const html = show([
      { from: 'farfoor', text: '<a href="https://example.com">Click</a> <img src=x>', gifts: [] },
    ]);

    expect(html).not.toMatch(/<a href="https|<img/);
    expect(html).toContain('&lt;a href=');
  });

  it('shows Farfoor thinking, without announcing it twice', () => {
    expect(show([], true)).toMatch(/<p aria-hidden="true"[^>]*>Farfoor is thinking…<\/p>/);
    expect(show([], false)).not.toContain('thinking');
  });

  it('speaks Arabic on the Arabic page', () => {
    const html = show([{ from: 'farfoor', text: 'فكرة', gifts: [mug] }], false, 'ar');

    expect(html).toContain('فرفور: ');
    expect(html).toContain('href="/ar/products/hand-painted-mug"');
  });
});

describe('the quick choices', () => {
  const choices = { recipients: ['Mom', 'Friend'], occasions: ['Birthday'] };
  const choose = (typed = NOTHING_TYPED, given = choices, locale: Locale = 'en') =>
    renderToStaticMarkup(
      <QuickChoices choices={given} typed={typed} locale={locale} text={getDictionary(locale)} />,
    );

  it('offers the shop’s people and occasions by name, and three budgets', () => {
    const html = choose();

    expect(html).toContain('<option value="Mom">Mom</option>');
    expect(html).toContain('<option value="Birthday">Birthday</option>');
    expect(html.match(/<option value="\d+">Up to AED\s\d+<\/option>/g)).toHaveLength(3);
    expect(html.match(/<option value="" selected="">/g)).toHaveLength(3);
  });

  it('shows again what was chosen', () => {
    const html = choose({ ...NOTHING_TYPED, recipient: 'Friend', budget: '200' });

    expect(html).toContain('<option value="Friend" selected="">');
    expect(html).toContain('<option value="200" selected="">');
  });

  it('offers only the budget when the tags could not be loaded', () => {
    const html = choose(NOTHING_TYPED, { recipients: [], occasions: [] });

    expect(html).not.toContain('name="recipient"');
    expect(html).not.toContain('name="occasion"');
    expect(html).toContain('name="budget"');
  });
});
