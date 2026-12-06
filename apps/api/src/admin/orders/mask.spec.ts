import { describe, expect, it } from 'vitest';
import { maskOptional, maskText } from './mask.js';

describe('maskText', () => {
  it('keeps the first letter and nothing else', () => {
    expect(maskText('Sulaiman Saker')).toBe('S•••');
    expect(maskText('sender@example.com')).toBe('s•••');
  });

  it('shows no length: a short and a long name look alike', () => {
    expect(maskText('Al')).toBe(maskText('Alexandria Montgomery'));
  });

  it('does not cut Arabic or emoji in half', () => {
    expect(maskText('فاطمة')).toBe('ف•••');
    expect(maskText('👩🏽‍🎨 Mia')).toBe('👩🏽‍🎨•••');
    expect(maskText('é')).toBe('é•••');
  });

  it('passes over invisible marks and spaces before the first letter', () => {
    expect(maskText('‏سارة')).toBe('س•••');
    expect(maskText('  Omar')).toBe('O•••');
  });

  it('gives only the mark for nothing', () => {
    expect(maskText('')).toBe('•••');
  });

  it('leaves out of the answer everything after the first letter', () => {
    expect(maskText('Zoe Hidden Surname')).not.toContain('Hidden');
  });
});

describe('maskOptional', () => {
  it('keeps an erased value erased', () => {
    expect(maskOptional(null)).toBeNull();
    expect(maskOptional(undefined)).toBeNull();
  });

  it('masks a value', () => {
    expect(maskOptional('Noor')).toBe('N•••');
  });
});
