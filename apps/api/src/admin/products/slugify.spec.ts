import { describe, expect, it } from 'vitest';
import { slugify } from './slugify.js';

describe('slugify', () => {
  it.each([
    ['Hand-painted Mug', 'hand-painted-mug'],
    ['  Mom’s   Gift!! ', 'mom-s-gift'],
    ['Café crème', 'cafe-creme'],
    ['Set No. 5', 'set-no-5'],
    ['---', ''],
    ['كوب مرسوم', ''],
    ['Mug كوب', 'mug'],
    ['A'.repeat(3), 'aaa'],
  ])('turns %j into %j', (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });

  it('only gives what a product address may hold', () => {
    expect(slugify('Ünïcode ✨ Gift & More')).toMatch(/^[a-z0-9-]*$/);
  });
});
