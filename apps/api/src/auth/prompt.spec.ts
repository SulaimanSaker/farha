import { PassThrough } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { openPrompt } from './prompt.js';

function terminal() {
  const input = new PassThrough();
  const output = new PassThrough();
  let shown = '';
  output.on('data', (chunk) => (shown += String(chunk)));
  return { prompt: openPrompt(input, output), input, shown: () => shown };
}

// Typed only once the question is waiting, as a person does.
const type = (input: PassThrough, text: string) => setImmediate(() => input.write(text));

describe('terminal questions', () => {
  it('shows what is typed for an ordinary question, and never for a secret one', async () => {
    const { prompt, input, shown } = terminal();

    type(input, 'admin@example.com\r');
    expect(await prompt.ask('Email: ')).toBe('admin@example.com');
    type(input, 'a very private phrase\r');
    expect(await prompt.ask('Password: ', { secret: true })).toBe('a very private phrase');
    prompt.close();

    expect(shown()).toContain('Email: ');
    expect(shown()).toContain('admin@example.com');
    expect(shown()).toContain('Password: ');
    expect(shown()).not.toContain('private');
  });

  it('does not show keys pressed before the question', async () => {
    const { prompt, input, shown } = terminal();

    input.write('typed too soon\r');
    await new Promise((resolve) => setImmediate(resolve));
    expect(await prompt.ask('Password: ', { secret: true })).toBe('typed too soon');
    prompt.close();

    expect(shown()).not.toContain('soon');
  });

  it('does not show a password pasted together with the answer before it', async () => {
    const { prompt, input, shown } = terminal();

    type(input, 'admin@example.com\ra very private phrase\r');
    await prompt.ask('Email: ');
    expect(await prompt.ask('Password: ', { secret: true })).toBe('a very private phrase');
    prompt.close();

    expect(shown()).not.toContain('private');
  });

  it('stops on Ctrl+C', async () => {
    const { prompt, input } = terminal();

    type(input, '\u0003');

    await expect(prompt.ask('Email: ')).rejects.toThrow('Cancelled.');
  });
});
