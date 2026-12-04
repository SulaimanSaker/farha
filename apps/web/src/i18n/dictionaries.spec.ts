import { describe, expect, it } from 'vitest';
import { getDictionary } from './dictionaries';

// These two deliberately show the other language.
const IN_OTHER_SCRIPT = new Set(['brandInOtherScript', 'languageSwitch']);

/** Every text of an entry: one, or one per plural form. */
const texts = (entry: string | object): string[] =>
  typeof entry === 'string' ? [entry] : Object.values(entry);

describe('translations', () => {
  const english = Object.entries(getDictionary('en'));
  const arabic = Object.entries(getDictionary('ar'));

  it('has the same entries in both languages', () => {
    expect(arabic.map(([key]) => key)).toEqual(english.map(([key]) => key));
  });

  it('writes Arabic entries in Arabic and English entries in English', () => {
    for (const [key, entry] of arabic) {
      if (IN_OTHER_SCRIPT.has(key)) continue;
      for (const text of texts(entry)) expect(text, key).toMatch(/\p{Script=Arabic}/u);
    }
    for (const [key, entry] of english) {
      if (IN_OTHER_SCRIPT.has(key)) continue;
      for (const text of texts(entry)) expect(text, key).not.toMatch(/\p{Script=Arabic}/u);
    }
  });
});
