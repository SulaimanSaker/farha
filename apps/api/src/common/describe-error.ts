// What may be logged about an unplanned error. Messages are left out on purpose: database
// errors quote the query's values, which can be names, emails or card messages.

interface ErrorFacts {
  code?: unknown;
  table?: unknown;
  constraint?: unknown;
}

export function describeError(error: unknown): string {
  if (!(error instanceof Error)) return `Thrown ${typeof error}`;

  const { code, table, constraint } = error as Error & ErrorFacts;
  const facts = [error.constructor.name];
  for (const [name, value] of Object.entries({ code, table, constraint })) {
    if (typeof value === 'string') facts.push(`${name}=${value}`);
  }

  // Only the places in the code, after the message that starts the stack.
  const stack = error.stack ?? '';
  const afterMessage = stack.slice(stack.indexOf(error.message) + error.message.length);
  const places = afterMessage.split('\n').filter((line) => /^\s+at /.test(line));

  return [facts.join(' '), ...places].join('\n');
}
