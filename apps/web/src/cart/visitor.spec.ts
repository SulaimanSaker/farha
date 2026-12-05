import { describe, expect, it } from 'vitest';
import { visitorAddress } from './visitor';

describe('visitorAddress', () => {
  it('vouches for nothing without a proxy of our own', () => {
    expect(visitorAddress('203.0.113.9', false)).toBeNull();
  });

  it.each([
    ['203.0.113.9', '203.0.113.9'],
    ['2001:db8::1', '2001:db8::1'],
    // The browser wrote the first; the proxy added the last.
    ['10.0.0.1, 203.0.113.9', '203.0.113.9'],
  ])('takes the last address of "%s" behind a proxy', (header, address) => {
    expect(visitorAddress(header, true)).toBe(address);
  });

  it.each([null, '', 'unknown', '203.0.113.9, nonsense', '203.0.113.9:80'])(
    'passes on nothing for %j',
    (header) => {
      expect(visitorAddress(header, true)).toBeNull();
    },
  );
});
