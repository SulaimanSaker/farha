import { describe, expect, it } from 'vitest';
import { cleanLine, countCharacters } from './text.js';

describe('cleanLine', () => {
  it.each([
    ['spaces around it', '  Happy birthday  ', 'Happy birthday'],
    ['line breaks', 'Happy\r\n\r\nbirthday\tMum', 'Happy birthday Mum'],
    ['control characters', 'Hap\u0000py\u0007 day\u009f', 'Happy day'],
    ['half of a broken character', 'Joy\ud800', 'Joy'],
  ])('removes %s', (_case, typed, stored) => {
    expect(cleanLine(typed)).toBe(stored);
  });

  it('keeps Arabic, emoji and angle brackets as they are', () => {
    const text = 'كل عام وأنتِ بخير 👨‍👩‍👧 <3';

    expect(cleanLine(text)).toBe(text);
  });

  it.each(['', '   ', '\n\t', '\u0000'])('is nothing for %j', (typed) => {
    expect(cleanLine(typed)).toBeNull();
  });
});

describe('countCharacters', () => {
  it('counts an emoji once', () => {
    expect(countCharacters('🎁🎁a')).toBe(3);
  });
});
