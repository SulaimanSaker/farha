import { describe, expect, it } from 'vitest';
import { describeError } from './describe-error.js';

const SECRET = 'sara@example.com';

describe('describeError', () => {
  it('names the error, its code and where it happened, without its message', () => {
    const error = Object.assign(new TypeError(`insert values ('${SECRET}') failed`), {
      code: '23505',
      table: 'order',
      constraint: 'order_number_unique',
      detail: `Key (sender_email)=(${SECRET}) already exists.`,
    });

    const logged = describeError(error);

    expect(logged.split('\n')[0]).toBe(
      'TypeError code=23505 table=order constraint=order_number_unique',
    );
    expect(logged).toContain('describe-error.spec');
    expect(logged).not.toContain(SECRET);
  });

  it('keeps nothing of a message made to look like the stack', () => {
    const error = new Error(`first line\n    at ${SECRET}`);

    expect(describeError(error)).not.toContain(SECRET);
  });

  it('says only the kind of a thing thrown that is no error', () => {
    expect(describeError(SECRET)).toBe('Thrown string');
  });
});
