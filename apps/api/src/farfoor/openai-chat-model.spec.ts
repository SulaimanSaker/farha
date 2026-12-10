// What really goes to OpenAI and comes back, with a server of this test's own in its place.
import { createServer, type IncomingHttpHeaders, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeError } from '../common/describe-error.js';
import { ChatModelError, type NewChat, type Writing } from './chat-model.js';
import { OpenAiChatModel } from './openai-chat-model.js';

const KEY = 'sk-test-secret-key';

interface Request {
  path: string;
  headers: IncomingHttpHeaders;
  body: Record<string, unknown>;
}

let server: Server;
let model: OpenAiChatModel;
let baseURL: string;
const requests: Request[] = [];
/** Answers to give in turn. With none left, a request is never answered. */
let answers: { status: number; body: object }[] = [];

beforeAll(async () => {
  server = createServer((request, response) => {
    let body = '';
    request.on('data', (part: Buffer) => (body += part.toString()));
    request.on('end', () => {
      requests.push({
        path: request.url ?? '',
        headers: request.headers,
        body: JSON.parse(body) as Record<string, unknown>,
      });
      const answer = answers.shift();
      if (!answer) return;
      response.writeHead(answer.status, { 'content-type': 'application/json' });
      response.end(JSON.stringify(answer.body));
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}/v1`;
  model = new OpenAiChatModel(KEY, { baseURL });
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

beforeEach(() => {
  requests.length = 0;
  answers = [];
});

const chat: NewChat = {
  instructions: 'Be Farfoor.',
  turns: [
    { from: 'farfoor', text: 'Hello' },
    { from: 'shopper', text: 'A mug please' },
  ],
  searchParameters: { type: 'object', properties: {}, required: [], additionalProperties: false },
  safetyId: 'abc123',
};

const signal = () => AbortSignal.timeout(5000);

const response = (output: object[], extra: object = {}) => ({
  status: 200,
  body: {
    id: 'resp_1',
    object: 'response',
    status: 'completed',
    output,
    usage: { input_tokens: 120, output_tokens: 30 },
    ...extra,
  },
});

const message = (content: object) => ({
  id: 'msg_1',
  type: 'message',
  role: 'assistant',
  status: 'completed',
  content: [content],
});

const said = (answer: object) =>
  message({ type: 'output_text', text: JSON.stringify(answer), annotations: [] });

const reasoning = { id: 'rs_1', type: 'reasoning', summary: [], encrypted_content: 'opaque' };
const searchCall = {
  id: 'fc_1',
  type: 'function_call',
  call_id: 'call_1',
  name: 'search_gifts',
  arguments: '{"recipient":"mom"}',
  status: 'completed',
};

const failureOf = async (work: Promise<unknown>): Promise<ChatModelError> => {
  const error = await work.then(
    () => null,
    (reason: unknown) => reason,
  );
  expect(error).toBeInstanceOf(ChatModelError);
  return error as ChatModelError;
};

describe('asking the model', () => {
  it('sends the conversation bounded, unstored and with only the search tool', async () => {
    answers = [response([said({ reply: 'Hi', gifts: ['mug'] })])];

    const step = await model.startChat(chat).next({ maySearch: true, signal: signal() });

    expect(step).toEqual({
      type: 'answer',
      reply: 'Hi',
      slugs: ['mug'],
      usage: { inputTokens: 120, outputTokens: 30 },
    });
    expect(requests[0]?.path).toBe('/v1/responses');
    expect(requests[0]?.headers.authorization).toBe(`Bearer ${KEY}`);
    expect(requests[0]?.body).toMatchObject({
      model: 'gpt-6-luna',
      instructions: 'Be Farfoor.',
      input: [
        { role: 'assistant', content: 'Hello' },
        { role: 'user', content: 'A mug please' },
      ],
      store: false,
      reasoning: { effort: 'low' },
      max_output_tokens: 500,
      tools: [{ type: 'function', name: 'search_gifts', strict: true }],
      tool_choice: 'auto',
      parallel_tool_calls: false,
      text: { format: { type: 'json_schema', strict: true } },
      safety_identifier: 'abc123',
    });
  });

  it('gives a search back with the reasoning that asked for it', async () => {
    answers = [response([reasoning, searchCall]), response([said({ reply: 'Hi', gifts: [] })])];
    const started = model.startChat({ ...chat, safetyId: null });

    const first = await started.next({ maySearch: true, signal: signal() });
    await started.next({ found: '{"gifts":[]}', maySearch: false, signal: signal() });

    expect(first).toMatchObject({ type: 'search', arguments: '{"recipient":"mom"}' });
    const second = requests[1]?.body as { input: { type?: string }[]; tool_choice: string };
    expect(second.tool_choice).toBe('none');
    expect(second.input.slice(2)).toMatchObject([
      { type: 'reasoning', encrypted_content: 'opaque' },
      { type: 'function_call', call_id: 'call_1' },
      { type: 'function_call_output', call_id: 'call_1', output: '{"gifts":[]}' },
    ]);
    expect(requests[0]?.body).not.toHaveProperty('safety_identifier');
  });

  it.each([
    ['a refusal', response([message({ type: 'refusal', refusal: 'No.' })])],
    [
      'a content filter',
      response([], { status: 'incomplete', incomplete_details: { reason: 'content_filter' } }),
    ],
  ])('reports %s as refused', async (_case, answer) => {
    answers = [answer];

    const step = await model.startChat(chat).next({ maySearch: true, signal: signal() });

    expect(step.type).toBe('refused');
  });

  it.each([
    [
      'an answer cut off',
      response([], { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } }),
      'incomplete_max_output_tokens',
    ],
    [
      'an answer that is not JSON',
      response([message({ type: 'output_text', text: 'Hi!', annotations: [] })]),
      'unreadable_answer',
    ],
    ['an answer of the wrong shape', response([said({ reply: 'Hi' })]), 'unreadable_answer'],
    ['a tool it was not given', response([{ ...searchCall, name: 'place_order' }]), 'unknown_tool'],
  ])('fails on %s', async (_case, answer, code) => {
    answers = [answer];

    const error = await failureOf(
      model.startChat(chat).next({ maySearch: true, signal: signal() }),
    );

    expect(error.code).toBe(code);
  });

  it('keeps only a code of an error, never its message, and does not try again', async () => {
    answers = [
      {
        status: 429,
        body: { error: { message: `Wrong key ${KEY} A mug please`, code: 'rate_limit_exceeded' } },
      },
    ];

    const error = await failureOf(
      model.startChat(chat).next({ maySearch: true, signal: signal() }),
    );

    expect(error.code).toBe('rate_limit_exceeded');
    expect(`${error.message} ${describeError(error)}`).not.toMatch(/sk-test|mug/);
    expect(requests).toHaveLength(1);
  });

  it('reads the last message when remarks come before the answer', async () => {
    const remark = message({ type: 'output_text', text: 'Looking…', annotations: [] });
    answers = [response([remark, said({ reply: 'Hi', gifts: [] })])];

    const step = await model.startChat(chat).next({ maySearch: true, signal: signal() });

    expect(step).toMatchObject({ type: 'answer', reply: 'Hi' });
  });

  it.each([
    ['without output', { status: 200, body: { status: 'completed' } }, 'TypeError'],
    [
      'that failed',
      response([], { status: 'failed', error: { code: 'server_error', message: KEY } }),
      'server_error',
    ],
  ])('fails on a reply %s', async (_case, answer, code) => {
    answers = [answer];

    const error = await failureOf(
      model.startChat(chat).next({ maySearch: true, signal: signal() }),
    );

    expect(error.code).toBe(code);
  });

  it('sends to OpenAI, whatever OPENAI_BASE_URL says', async () => {
    vi.stubEnv('OPENAI_BASE_URL', 'http://elsewhere.invalid/v1');
    // Nothing is sent: the request is caught before it leaves.
    const sent = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('not sent'));
    try {
      await failureOf(new OpenAiChatModel(KEY).isFlagged(['one'], signal()));

      expect(String(sent.mock.calls[0]?.[0])).toBe('https://api.openai.com/v1/moderations');
    } finally {
      sent.mockRestore();
      vi.unstubAllEnvs();
    }
  });

  it('gives up when its time is over', async () => {
    const error = await failureOf(
      model.startChat(chat).next({ maySearch: true, signal: AbortSignal.timeout(100) }),
    );

    expect(error.code).toBe('timeout');
  });

  it('writes nothing, even when OPENAI_LOG asks for everything', async () => {
    vi.stubEnv('OPENAI_LOG', 'debug');
    const writes = (['debug', 'info', 'warn', 'error', 'log'] as const).map((level) =>
      vi.spyOn(console, level),
    );
    try {
      const noisy = new OpenAiChatModel(KEY, { baseURL });
      answers = [{ status: 500, body: {} }];
      await failureOf(noisy.startChat(chat).next({ maySearch: true, signal: signal() }));

      expect(writes.flatMap((spy) => spy.mock.calls)).toEqual([]);
    } finally {
      vi.unstubAllEnvs();
      for (const spy of writes) spy.mockRestore();
    }
  });
});

describe('moderation', () => {
  const verdicts = (...flagged: boolean[]) => ({
    status: 200,
    body: { id: 'modr_1', results: flagged.map((value) => ({ flagged: value })) },
  });

  it('checks all the texts in one request', async () => {
    answers = [verdicts(false, true), verdicts(false, false)];

    expect(await model.isFlagged(['one', 'two'], signal())).toBe(true);
    expect(await model.isFlagged(['one', 'two'], signal())).toBe(false);
    expect(requests[0]).toMatchObject({
      path: '/v1/moderations',
      body: { model: 'omni-moderation-latest', input: ['one', 'two'] },
    });
  });

  it('gives up when its time is over', async () => {
    const error = await failureOf(model.isFlagged(['one'], AbortSignal.timeout(100)));

    expect(error.code).toBe('timeout');
  });

  it('fails when a text gets no verdict', async () => {
    answers = [verdicts(false)];

    const error = await failureOf(model.isFlagged(['one', 'two'], signal()));

    expect(error.code).toBe('moderation_incomplete');
  });
});

describe('writing a card message', () => {
  const writing = (): Writing => ({
    instructions: 'Write a card.',
    input: 'Gift: Mug',
    safetyId: 'abc123',
    signal: signal(),
  });

  it('asks for one text, unstored, bounded and with no tools', async () => {
    answers = [response([said({ message: 'Happy birthday!' })])];

    const result = await model.write(writing());

    expect(result).toEqual({
      type: 'text',
      text: 'Happy birthday!',
      usage: { inputTokens: 120, outputTokens: 30 },
    });
    expect(requests[0]?.path).toBe('/v1/responses');
    expect(requests[0]?.body).toMatchObject({
      model: 'gpt-6-luna',
      instructions: 'Write a card.',
      input: 'Gift: Mug',
      store: false,
      reasoning: { effort: 'low' },
      max_output_tokens: 500,
      text: { format: { type: 'json_schema', name: 'farfoor_card_message', strict: true } },
      safety_identifier: 'abc123',
    });
    expect(requests[0]?.body).not.toHaveProperty('tools');
  });

  it.each([
    ['a refusal', response([message({ type: 'refusal', refusal: 'No.' })])],
    [
      'a content filter',
      response([], { status: 'incomplete', incomplete_details: { reason: 'content_filter' } }),
    ],
  ])('reports %s as refused', async (_case, answer) => {
    answers = [answer];

    expect((await model.write(writing())).type).toBe('refused');
  });

  it.each([
    [
      'a text cut off',
      response([], { status: 'incomplete', incomplete_details: { reason: 'max_output_tokens' } }),
      'incomplete_max_output_tokens',
    ],
    ['a text of the wrong shape', response([said({ reply: 'Hi' })]), 'unreadable_answer'],
    [
      'a text that is not JSON',
      response([message({ type: 'output_text', text: 'Hi!', annotations: [] })]),
      'unreadable_answer',
    ],
    ['an error', { status: 500, body: { error: { message: `Key ${KEY}` } } }, 'status_500'],
  ])('fails on %s, with a code only', async (_case, answer, code) => {
    answers = [answer];

    const error = await failureOf(model.write(writing()));

    expect(error.code).toBe(code);
    expect(describeError(error)).not.toContain(KEY);
  });

  it('gives up when no answer comes in time', async () => {
    const error = await failureOf(model.write({ ...writing(), signal: AbortSignal.timeout(50) }));

    expect(error.code).toBe('timeout');
  });
});
