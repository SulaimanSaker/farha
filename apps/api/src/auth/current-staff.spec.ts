import { describe, expect, it } from 'vitest';
import { roleOf } from './current-staff.js';

describe('roleOf', () => {
  it('gives the role the guard found', () => {
    expect(roleOf({ staff: { role: 'DEMO' } })).toBe('DEMO');
    expect(roleOf({ staff: { role: 'ADMIN' } })).toBe('ADMIN');
  });

  it('refuses a request the guard did not see, rather than guess a role', () => {
    expect(() => roleOf({})).toThrow(expect.objectContaining({ status: 401 }));
  });
});
