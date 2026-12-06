import type { MikroORM } from '@mikro-orm/postgresql';
import { PassThrough } from 'node:stream';
import { afterEach, describe, expect, it } from 'vitest';
import { createAdminCommand } from './create-admin-command.js';

afterEach(() => {
  // The command marks the process as failed, which here is the test run itself.
  process.exitCode = undefined;
});

const EMAIL = 'admin@example.com';
const PASSWORD = 'a long password for tests';

/** A database that remembers what it was given, or fails the way PostgreSQL's errors read. */
function database({ failing = false } = {}) {
  const created: { passwordHash: string }[] = [];
  const em = {
    count: async () => 0,
    create: (_entity: unknown, values: { passwordHash: string }) => void created.push(values),
    flush: async () => {
      if (failing) throw new Error(`insert failed: ${created[0]?.passwordHash}`);
    },
  };
  return { orm: { em: { fork: () => em } } as unknown as MikroORM, created };
}

/** Answers each question as it is asked. */
function terminal(answers: string[], isTTY = true) {
  const input = Object.assign(new PassThrough(), { isTTY });
  const output = new PassThrough();
  output.on('data', (chunk) => {
    if (/: $/.test(String(chunk))) {
      const answer = answers.shift();
      setImmediate(() => input.write(`${answer}\r`));
    }
  });
  return { input, output };
}

describe('the create-admin command', () => {
  it('creates the account when the password is typed the same twice', async () => {
    const { orm, created } = database();

    const said = await createAdminCommand(orm, terminal([EMAIL, PASSWORD, PASSWORD]));

    expect(said).toBe('Admin account created.');
    expect(created).toMatchObject([{ email: EMAIL, role: 'ADMIN' }]);
    expect(process.exitCode).toBeUndefined();
  });

  it('creates nothing when the two passwords differ', async () => {
    const { orm, created } = database();

    const said = await createAdminCommand(orm, terminal([EMAIL, PASSWORD, `${PASSWORD}!`]));

    expect(said).toBe('Not created. The two passwords are not the same.');
    expect(created).toEqual([]);
    expect(process.exitCode).toBe(1);
  });

  it('asks nothing without a terminal', async () => {
    const { orm, created } = database();

    const said = await createAdminCommand(orm, terminal([EMAIL, PASSWORD, PASSWORD], false));

    expect(said).toContain('Run this in a terminal');
    expect(created).toEqual([]);
    expect(process.exitCode).toBe(1);
  });

  it('does not repeat what a database error quotes', async () => {
    const { orm, created } = database({ failing: true });

    const said = await createAdminCommand(orm, terminal([EMAIL, PASSWORD, PASSWORD]));

    expect(said).toMatch(/^Not created\. Error/);
    expect(said).not.toContain(created[0]?.passwordHash);
    expect(said).not.toContain('insert failed');
    expect(process.exitCode).toBe(1);
  });
});
