// Questions in a terminal, where a password is typed without being shown.
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { AccountError } from './create-admin.js';

export function openPrompt(input: NodeJS.ReadableStream, output: NodeJS.WritableStream) {
  // Closed except while a visible answer is awaited, so that keys pressed early are not
  // shown either.
  let shown = false;
  const echo = new Writable({
    write(chunk, _encoding, done) {
      if (shown) output.write(chunk);
      done();
    },
  });
  // No history, so that an arrow key cannot bring a password back.
  const lines = createInterface({ input, output: echo, terminal: true, historySize: 0 });
  const answers = lines[Symbol.asyncIterator]();
  // Closed as the line ends, before the rest of a pasted text is read: waiting for the
  // answer to arrive would be too late.
  lines.on('line', () => {
    shown = false;
  });

  async function ask(question: string, { secret = false } = {}): Promise<string> {
    output.write(question);
    shown = !secret;
    const answer = await answers.next();
    if (secret) output.write('\n');
    // Ctrl+C or the end of the input.
    if (answer.done) throw new AccountError('Cancelled.');
    return answer.value;
  }

  return { ask, close: () => lines.close() };
}
