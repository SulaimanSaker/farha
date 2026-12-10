import { describe, expect, it } from 'vitest';
import type { ProductSummary } from '../api/catalog';
import { formatPrice } from '../i18n/format';
import {
  composeQuestion,
  readConversation,
  readGift,
  readGifts,
  turnsToSend,
} from './conversation';
import { NOTHING_TYPED, type Said } from './state';

const mug: ProductSummary = {
  slug: 'hand-painted-mug',
  name: 'Hand-painted mug',
  priceFils: 65_00,
  image: { path: '/images/products/hand-painted-mug.svg', alt: 'A mug' },
  inStock: true,
};

const conversation: Said[] = [
  { from: 'shopper', text: 'A gift for my sister', gifts: [] },
  { from: 'farfoor', text: 'Here is an idea.', gifts: [mug] },
];

const sent = (value: unknown) => readConversation(JSON.stringify(value));

describe('reading the conversation the form sent', () => {
  it('reads back what the page wrote', () => {
    expect(sent(conversation)).toEqual(conversation);
  });

  it.each([
    ['text that is not JSON', 'not json'],
    ['an object', JSON.stringify({ from: 'shopper' })],
    ['too many turns', JSON.stringify(Array.from({ length: 21 }, () => conversation[0]))],
  ])('starts again from %s', (_case, raw) => {
    expect(readConversation(raw)).toEqual([]);
  });

  it.each([
    ['an unknown speaker', { from: 'shop', text: 'Hi', gifts: [] }],
    ['no text', { from: 'shopper', text: '', gifts: [] }],
    ['a shopper turn too long', { from: 'shopper', text: 'a'.repeat(301), gifts: [] }],
    ['a reply too long', { from: 'farfoor', text: 'a'.repeat(601), gifts: [] }],
    ['a turn that is not an object', 'Hi'],
  ])('starts again when one turn has %s', (_case, turn) => {
    expect(sent([...conversation, turn])).toEqual([]);
  });

  it('counts characters as the API does, so an emoji is one', () => {
    const turn = { from: 'shopper', text: '🎁'.repeat(300), gifts: [] };

    expect(sent([turn])).toEqual([turn]);
  });

  it('keeps gifts only on Farfoor’s turns, and at most three', () => {
    const read = sent([
      { from: 'shopper', text: 'Hi', gifts: [mug] },
      { from: 'farfoor', text: 'Ideas', gifts: [mug, mug, mug, mug] },
    ]);

    expect(read[0]?.gifts).toEqual([]);
    expect(read[1]?.gifts).toHaveLength(3);
  });
});

describe('reading a gift', () => {
  it.each([
    ['a slug that is not one', { slug: '../admin' }],
    ['no name', { name: '' }],
    ['a price in AED with a fraction', { priceFils: 65.5 }],
    ['a price below zero', { priceFils: -1 }],
    ['no stock state', { inStock: 'yes' }],
  ])('leaves out a gift with %s', (_case, change) => {
    expect(readGift({ ...mug, ...change })).toBeNull();
    expect(readGifts([{ ...mug, ...change }, mug])).toEqual([mug]);
  });

  it.each([
    'https://example.com/images/a.svg',
    '//example.com/images/a.svg',
    '/images/../admin.svg',
    'javascript:alert(1)',
    '/images/a.svg?x=1',
  ])('shows no picture from %s', (path) => {
    expect(readGift({ ...mug, image: { path, alt: 'A' } })).toEqual({ ...mug, image: null });
  });

  it('keeps only what a card shows', () => {
    expect(readGift({ ...mug, description: 'More', costFils: 1 })).toEqual(mug);
  });
});

describe('the shopper’s message', () => {
  const typed = {
    text: '  she loves\ncoffee ',
    recipient: 'Sister',
    occasion: 'Birthday',
    budget: '100',
  };

  it('starts with the quick choices, then what was typed, on one line', () => {
    expect(composeQuestion(typed, true, 'en')).toBe(
      `For: Sister, Occasion: Birthday, Budget: up to ${formatPrice(100_00, 'en')}, she loves coffee`,
    );
  });

  it('is written in the page’s language', () => {
    expect(
      composeQuestion({ ...typed, recipient: 'أختي', occasion: 'عيد ميلاد' }, true, 'ar'),
    ).toBe(
      `لمن: أختي، المناسبة: عيد ميلاد، الميزانية: حتى ${formatPrice(100_00, 'ar')}، she loves coffee`,
    );
  });

  it('leaves the choices out after the first message', () => {
    expect(composeQuestion(typed, false, 'en')).toBe('she loves coffee');
  });

  it('takes only a budget it offers, and no long names', () => {
    const odd = { ...NOTHING_TYPED, budget: '99', recipient: 'a'.repeat(41), occasion: '\n' };

    expect(composeQuestion(odd, true, 'en')).toBe('');
  });

  it('is empty with nothing chosen or typed', () => {
    expect(composeQuestion({ ...NOTHING_TYPED, text: ' \t ' }, true, 'en')).toBe('');
  });
});

describe('what is sent to the API', () => {
  it('is the last six turns, the new question last, without the gifts', () => {
    const long = [...conversation, ...conversation, ...conversation];

    const turns = turnsToSend(long, 'Cheaper please');

    expect(turns).toHaveLength(6);
    expect(turns.at(-1)).toEqual({ from: 'shopper', text: 'Cheaper please' });
    expect(turns[0]).toEqual({ from: 'farfoor', text: 'Here is an idea.' });
  });
});
