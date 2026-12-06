// The timer, without a database: every task fails here, which must not stop the others.
import type { MikroORM } from '@mikro-orm/postgresql';
import { Logger } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TasksService } from './tasks.service.js';

const fork = vi.fn(() => {
  throw new Error('sender@example.com');
});
const service = () => new TasksService({ em: { fork } } as unknown as MikroORM, null);

beforeEach(() => {
  vi.useFakeTimers();
  fork.mockClear();
  vi.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('TasksService', () => {
  it('runs every task each minute, from the first minute until it stops', async () => {
    const tasks = service();
    tasks.onApplicationBootstrap();

    await vi.advanceTimersByTimeAsync(59_000);
    expect(fork).toHaveBeenCalledTimes(0);

    await vi.advanceTimersByTimeAsync(1_000);
    expect(fork).toHaveBeenCalledTimes(5);

    await vi.advanceTimersByTimeAsync(60_000);
    expect(fork).toHaveBeenCalledTimes(10);

    tasks.onModuleDestroy();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(fork).toHaveBeenCalledTimes(10);
  });

  it('logs a failure without its message', async () => {
    await service().run();

    const logged = vi.mocked(Logger.prototype.error).mock.calls.join('\n');
    expect(logged).toContain('Could not release expired holds');
    expect(logged).toContain('Could not send refunds that are due');
    expect(logged).toContain('Could not delete expired gift boxes');
    expect(logged).toContain('Could not delete expired staff sessions');
    expect(logged).not.toContain('sender@example.com');
  });
});
