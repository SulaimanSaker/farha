// No test starts the development server, so this one holds the setting it depends on.
import { describe, expect, it } from 'vitest';
import config from '../next.config';

describe('next.config', () => {
  // Without it, "next dev" prints what forms hold: card messages, names and addresses.
  it('does not let the development server log what server actions are given', () => {
    expect(config.logging).toEqual({ serverFunctions: false });
  });
});
