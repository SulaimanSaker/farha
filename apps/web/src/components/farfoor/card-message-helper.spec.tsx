// What the card message helper shows, in states the browser tests cannot all reach.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { CardState } from '../../farfoor/state';
import { getDictionary } from '../../i18n/dictionaries';
import { CardMessageHelper, type CardTags } from './card-message-helper';

const text = getDictionary('en');
const values = { sku: 'MUG', wrap: '', message: '', quantity: 1 };
const offered = (change: Partial<NonNullable<CardState>> = {}): CardState => ({
  values,
  recipient: '',
  occasion: '',
  suggestion: null,
  used: false,
  error: null,
  ...change,
});

const show = (
  state: CardState = null,
  { writing = false, usedNow = false, tags = { recipients: [], occasions: [] } as CardTags } = {},
) =>
  renderToStaticMarkup(
    <CardMessageHelper
      product="mug"
      tags={tags}
      state={state}
      writing={writing}
      busy={writing}
      usedNow={usedNow}
      onUse={() => undefined}
      text={text}
    />,
  );

describe('the card message helper', () => {
  it('offers to ask Farfoor, says the message comes from AI, and offers nothing to use', () => {
    const html = show();

    expect(html).toContain('Ask Farfoor to write it');
    expect(html).toContain(text.cardNotice.replaceAll("'", '&#x27;'));
    expect(html).not.toContain('Use it');
    expect(html).not.toContain('<select');
  });

  it('offers the gift’s own people and occasions, and shows the ones chosen', () => {
    const tags = {
      recipients: [{ slug: 'mom', name: 'Mom' }],
      occasions: [{ slug: 'eid', name: 'Eid' }],
    };

    const html = show(offered({ occasion: 'eid' }), { tags });

    expect(html).toContain('<option value="mom">Mom</option>');
    expect(html).toContain('<option value="eid" selected="">Eid</option>');
  });

  it('shows a suggestion as plain text, with "Use it", and reads it out', () => {
    const html = show(offered({ suggestion: '<b>Hi</b> <a href="https://example.com">x</a>' }));

    expect(html).not.toMatch(/<b>|<a href/);
    expect(html).toContain('&lt;b&gt;Hi&lt;/b&gt;');
    expect(html).toContain('Use it');
    expect(html).toContain('Write another');
    expect(html).toMatch(/role="status"[^>]*>Farfoor suggests: &lt;b&gt;/);
  });

  it('says when the suggestion was put in the card', () => {
    expect(show(offered({ used: true }))).toContain(text.cardUsed.replaceAll("'", '&#x27;'));
    expect(show(offered({ suggestion: 'Hi' }), { usedNow: true })).toContain('now in your card');
  });

  it('shows that Farfoor is writing, and not the last answer', () => {
    const html = show(offered({ suggestion: 'Old', error: null }), { writing: true });

    expect(html).toContain('Farfoor is writing…');
    expect(html).not.toContain('Old');
  });

  it('says why no message came', () => {
    expect(show(offered({ error: 'FARFOOR_DAILY_LIMIT' }))).toContain(
      'Farfoor has written all it can for today.',
    );
  });
});
