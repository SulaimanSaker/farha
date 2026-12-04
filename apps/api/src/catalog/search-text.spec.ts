import { describe, expect, it } from 'vitest';
import { escapeLike, normalizeSearchText, searchWords } from './search-text.js';

describe('normalizeSearchText', () => {
  it.each([
    ['hamza above, below and madda', 'أ إ آ', 'ا ا ا'],
    ['hamza on waw and ya', 'ؤ ئ', 'و ي'],
    ['alef maksura', 'مستشفى', 'مستشفي'],
    ['ta marbuta', 'هدية', 'هديه'],
    ['vowel marks', 'هَدِيَّةٌ', 'هديه'],
    ['elongation', 'هـــدية', 'هديه'],
    ['direction marks', '‏هدية‎', 'هديه'],
    ['Persian and Urdu keyboard letters', 'یدوی کوب', 'يدوي كوب'],
    ['capitals and accents', 'Café GIFT', 'cafe gift'],
    ['extra space and control characters', ' a\u0000\tb\n ', 'a b'],
  ])('simplifies %s', (_case, input, expected) => {
    expect(normalizeSearchText(input)).toBe(expected);
  });
});

describe('searchWords', () => {
  it('splits into simplified words', () => {
    expect(searchWords('  Candle   هدية ')).toEqual(['candle', 'هديه']);
  });

  it('treats punctuation as a gap between words', () => {
    expect(searchWords('candles? (mug), "gift"! شموع، كوب؛ هدية؟')).toEqual([
      'candles',
      'mug',
      'gift',
      'شموع',
      'كوب',
      'هديه',
    ]);
  });

  it('keeps characters that may be searched for', () => {
    expect(searchWords("100% a_b \\ hand-poured mom's")).toEqual([
      '100%',
      'a_b',
      '\\',
      'hand-poured',
      "mom's",
    ]);
  });

  it('searches for punctuation when there is nothing else', () => {
    expect(searchWords(' ? ')).toEqual(['?']);
  });

  it('drops the Arabic article, but not from short words', () => {
    expect(searchWords('القهوة العيد الأم ال')).toEqual(['قهوه', 'عيد', 'الام', 'ال']);
  });

  it('finds no words in blank text', () => {
    expect(searchWords(' ـ ')).toEqual([]);
  });
});

describe('escapeLike', () => {
  it('escapes the characters LIKE treats specially', () => {
    expect(escapeLike('50%_\\')).toBe('50\\%\\_\\\\');
  });
});
