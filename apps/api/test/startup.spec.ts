import { afterEach, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
});

it('the entry point refuses to start without DATABASE_URL', async () => {
  vi.stubEnv('DATABASE_URL', '');

  await expect(import('../src/main.js')).rejects.toThrow('DATABASE_URL is required');
});
