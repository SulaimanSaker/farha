import { describe, expect, it } from 'vitest';
import { getDictionary } from './dictionaries';

// These two deliberately show the other language.
const IN_OTHER_SCRIPT = new Set(['brandInOtherScript', 'languageSwitch']);

describe('translations', () => {
  const english = Object.entries(getDictionary('en'));
  const arabic = Object.entries(getDictionary('ar'));

  it('has the same entries in both languages', () => {
    expect(arabic.map(([key]) => key)).toEqual(english.map(([key]) => key));
  });

  it('writes Arabic entries in Arabic and English entries in English', () => {
    for (const [key, text] of arabic) {
      if (!IN_OTHER_SCRIPT.has(key)) expect(text, key).toMatch(/\p{Script=Arabic}/u);
    }
    for (const [key, text] of english) {
      if (!IN_OTHER_SCRIPT.has(key)) expect(text, key).not.toMatch(/\p{Script=Arabic}/u);
    }
  });
});
