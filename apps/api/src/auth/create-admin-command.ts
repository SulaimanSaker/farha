// "create-admin" of the database commands: asks in the terminal, never in arguments or
// variables, which shells and process lists keep.
import type { MikroORM } from '@mikro-orm/postgresql';
import { describeError } from '../common/describe-error.js';
import { MIN_PASSWORD_CHARACTERS } from './auth-limits.js';
import { AccountError, createAdmin } from './create-admin.js';
import { openPrompt } from './prompt.js';

interface Terminal {
  input: NodeJS.ReadableStream & { isTTY?: boolean };
  output: NodeJS.WritableStream;
}

async function askAndCreate(orm: MikroORM, { input, output }: Terminal): Promise<string> {
  if (!input.isTTY) {
    throw new AccountError('Run this in a terminal, and type the password there.');
  }
  const prompt = openPrompt(input, output);
  try {
    const email = await prompt.ask('Admin email: ');
    const password = await prompt.ask(
      `Password (at least ${MIN_PASSWORD_CHARACTERS} characters, not shown): `,
      { secret: true },
    );
    if ((await prompt.ask('Password again: ', { secret: true })) !== password) {
      throw new AccountError('The two passwords are not the same.');
    }
    await createAdmin(orm.em.fork(), email, password);
    return 'Admin account created.';
  } finally {
    prompt.close();
  }
}

/** Tests pass `terminal` to stand in for the keyboard and screen. */
export async function createAdminCommand(
  orm: MikroORM,
  terminal: Terminal = { input: process.stdin, output: process.stdout },
): Promise<string> {
  try {
    return await askAndCreate(orm, terminal);
  } catch (error) {
    process.exitCode = 1;
    if (error instanceof AccountError) return `Not created. ${error.message}`;
    // A database error quotes the values, the password's hash among them.
    return `Not created. ${describeError(error)}`;
  }
}
