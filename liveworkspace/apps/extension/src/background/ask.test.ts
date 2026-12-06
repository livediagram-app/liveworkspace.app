import { describe, expect, it, vi } from 'vitest';
import { ASK_MAX_ONE_PASSAGE_CHARS } from '@liveworkspace/ask';
import { event } from '../test/setup';
import type { AskReply } from '../shared/ask';
import type { Api } from './api';
import {
  answer,
  pagePassages,
  PAGE_PASSAGES_MAX,
  serveAsk,
  streamAsk,
  withoutCitations,
} from './ask';

const enc = new TextEncoder();

/** An SSE body that arrives in the pieces given, split mid-event as a network would. */
function sseResponse(chunks: string[]) {
  return new Response(
    new ReadableStream({
      start(c) {
        for (const chunk of chunks) c.enqueue(enc.encode(chunk));
        c.close();
      },
    }),
    { status: 200, headers: { 'Content-Type': 'text/event-stream' } },
  );
}
const ev = (e: object) => `event: x\ndata: ${JSON.stringify(e)}\n\n`;

function setup(raw: Api['raw']) {
  const index = {
    listItems: vi.fn(async (q: { app?: string; q?: string }) =>
      q.app === 'liveknowledge'
        ? { items: [{ id: 'kb1', app: 'liveknowledge', title: 'Handbook' }] }
        : {
            items: [
              { id: 'i1', app: 'liveplanner', title: 'Checkout retries', updatedAt: 0 },
              { id: 'x', app: 'nope', title: 'X', updatedAt: 0 },
            ],
          },
    ),
  };
  const app = vi.fn(async () => ({
    results: [
      { tab: 'pg1', title: 'On-call', snippet: 'Retry <mark>three</mark> times' },
      { tab: 'pg2', title: 'Empty' },
    ],
  }));
  return { index, app, api: { index, app, raw } as unknown as Api };
}

describe('the page as passages', () => {
  it('cuts the page at the route’s size, at most PAGE_PASSAGES_MAX', () => {
    const long = 'a'.repeat(ASK_MAX_ONE_PASSAGE_CHARS * (PAGE_PASSAGES_MAX + 2));
    const passages = pagePassages({
      title: 'Pay',
      url: 'https://a.example',
      text: long,
      selection: false,
    });
    expect(passages).toHaveLength(PAGE_PASSAGES_MAX);
    expect(passages[0]).toMatchObject({
      id: 'page-1',
      kind: 'Web Page',
      title: 'Pay',
      tabId: 'page',
    });
    expect(
      pagePassages({ title: '', url: 'https://a.example', text: '  ', selection: true }),
    ).toEqual([
      expect.objectContaining({
        id: 'page-1',
        kind: 'Selection',
        title: 'This page',
        text: 'This page\nhttps://a.example',
      }),
    ]);
  });

  it('takes citations out of an answer', () => {
    expect(withoutCitations('It fails [1][2]. Retry it [1, 3].')).toBe('It fails. Retry it.');
  });
});

describe('streamAsk', () => {
  it('reads events split across chunks and ends with the last one', async () => {
    const whole =
      ev({ type: 'delta', text: 'Hel' }) +
      ev({ type: 'delta', text: 'lo' }) +
      `data: ${JSON.stringify({ type: 'done', text: 'Hello', sources: [], provider: 'built-in', model: 'm' })}`;
    const raw = vi.fn(async () =>
      sseResponse([
        whole.slice(0, 20),
        whole.slice(20, 61),
        whole.slice(61),
        '\n\ndata: not json\n\n',
      ]),
    );
    const seen: string[] = [];
    await streamAsk({ raw } as unknown as Api, { question: 'q', passages: [] }, (e) =>
      seen.push(e.type === 'delta' ? e.text : e.type),
    );
    expect(seen).toEqual(['Hel', 'lo', 'done']);
  });

  it('turns a refusal before the stream into an RpcError', async () => {
    const raw = vi.fn(
      async () => new Response(JSON.stringify({ message: 'Used up' }), { status: 429 }),
    );
    await expect(
      streamAsk({ raw } as unknown as Api, { question: 'q', passages: [] }, () => undefined),
    ).rejects.toMatchObject({ code: 'refused', message: 'Used up' });
    raw.mockResolvedValueOnce(new Response('{}', { status: 401 }));
    await expect(
      streamAsk({ raw } as unknown as Api, { question: 'q', passages: [] }, () => undefined),
    ).rejects.toMatchObject({ code: 'signed_out' });
    raw.mockResolvedValueOnce(new Response('', { status: 500 }));
    await expect(
      streamAsk({ raw } as unknown as Api, { question: 'q', passages: [] }, () => undefined),
    ).rejects.toMatchObject({ code: 'failed' });
  });
});

describe('answer', () => {
  it('sends the page and the workspace’s matches, streams the answer and names the cited sources', async () => {
    const raw = vi.fn(async () =>
      sseResponse([
        ev({ type: 'delta', text: 'Retry three times ' }),
        ev({ type: 'delta', text: '[1][2].' }),
        ev({
          type: 'done',
          text: 'x',
          sources: [
            { id: 'page-1', number: 1 },
            { id: 'kb:kb1:pg1:0', number: 2 },
            { id: 'item:i1', number: 3 },
            { id: 'item:i1', number: 4 },
            { id: 'gone', number: 5 },
          ],
          provider: 'built-in',
          model: 'm',
        }),
      ]),
    );
    const { api, index, app } = setup(raw);
    const replies: AskReply[] = [];
    await answer(
      api,
      {
        question: 'How do checkout retries work?',
        context: {
          title: 'Checkout',
          url: 'https://acme.example/c',
          text: 'Payment failed',
          selection: false,
        },
        history: [{ question: 'a', answer: 'b' }],
      },
      (r) => replies.push(r),
    );
    // The question's longest content words, one title search each, and the newest knowledgebases' search.
    expect(index.listItems).toHaveBeenCalledWith(
      { view: 'all', q: 'checkout', limit: 4 },
      expect.anything(),
    );
    expect(index.listItems).toHaveBeenCalledWith(
      { view: 'recent', app: 'liveknowledge', limit: 2 },
      expect.anything(),
    );
    expect(app).toHaveBeenCalledWith(
      'liveknowledge',
      '/documents/kb1/search?q=How%20do%20checkout%20retries%20work%3F',
      expect.anything(),
    );
    const body = JSON.parse(
      (raw.mock.calls[0] as unknown as [string, RequestInit])[1].body as string,
    ) as {
      question: string;
      passages: { id: string; text: string }[];
      turns: unknown[];
    };
    expect(body.question).toBe('How do checkout retries work?');
    expect(body.turns).toEqual([{ question: 'a', answer: 'b' }]);
    expect(body.passages.map((p) => p.id)).toEqual(['page-1', 'kb:kb1:pg1:0', 'item:i1']);
    expect(body.passages[1]!.text).toBe('Retry three times');
    expect(replies).toEqual([
      { type: 'delta', text: 'Retry three times ' },
      { type: 'delta', text: '[1][2].' },
      {
        type: 'sources',
        sources: [
          { title: 'This Page', url: 'https://acme.example/c', app: null, itemId: null },
          {
            title: 'On-call',
            url: expect.stringMatching(/kb1#t=pg1$/),
            app: 'liveknowledge',
            itemId: 'kb1',
          },
          {
            title: 'Checkout retries',
            url: expect.stringMatching(/i1$/),
            app: 'liveplanner',
            itemId: 'i1',
          },
        ],
      },
      { type: 'done' },
    ]);
  });

  it('says when the answer stops early, when the route errs, and when there is nothing to read', async () => {
    const replies: AskReply[] = [];
    const raw = vi.fn(async () => sseResponse([ev({ type: 'delta', text: 'Half' })]));
    await answer(
      setup(raw).api,
      { question: 'q?', context: { title: 't', url: 'u', text: 'x', selection: false } },
      (r) => replies.push(r),
    );
    expect(replies.at(-1)).toEqual({
      type: 'error',
      message: 'The answer stopped before it finished. Ask again.',
    });
    raw.mockResolvedValueOnce(
      sseResponse([ev({ type: 'error', kind: 'k', message: 'Key failed' })]),
    );
    await answer(
      setup(raw).api,
      { question: 'q?', context: { title: 't', url: 'u', text: 'x', selection: false } },
      (r) => replies.push(r),
    );
    expect(replies.at(-1)).toEqual({ type: 'error', message: 'Key failed' });

    const empty = {
      index: { listItems: vi.fn(async () => ({ items: [] })) },
      app: vi.fn(),
      raw,
    } as unknown as Api;
    await answer(empty, { question: 'zz' }, (r) => replies.push(r));
    expect(replies.at(-1)).toMatchObject({
      type: 'error',
      message: expect.stringContaining('Nothing in your workspace'),
    });
    await answer(empty, { question: '  ' }, (r) => replies.push(r));
    expect(replies.at(-1)).toEqual({ type: 'error', message: 'Ask a question first.' });
  });
});

describe('serveAsk', () => {
  function port() {
    const onMessage = event();
    const onDisconnect = event();
    return { name: 'ask', onMessage, onDisconnect, postMessage: vi.fn() };
  }

  it('answers over the port and stops when the panel closes', async () => {
    let signal: AbortSignal | undefined;
    const raw = vi.fn(async (_url: string, init: RequestInit) => {
      signal = init.signal ?? undefined;
      return sseResponse([
        ev({ type: 'delta', text: 'Hi' }),
        ev({ type: 'done', text: 'Hi', sources: [], provider: 'built-in', model: 'm' }),
      ]);
    });
    const p = port();
    serveAsk(setup(raw as unknown as Api['raw']).api, p as unknown as chrome.runtime.Port);
    p.onMessage.fire({
      question: 'Hello there?',
      context: { title: 't', url: 'u', text: 'x', selection: false },
    });
    await vi.waitFor(() => expect(p.postMessage).toHaveBeenCalledWith({ type: 'done' }));
    expect(p.postMessage).toHaveBeenCalledWith({ type: 'delta', text: 'Hi' });
    p.onDisconnect.fire();
    expect(signal?.aborted).toBe(true);
  });

  it('ignores what is not a question, and says why a question failed', async () => {
    const raw = vi.fn(async () => {
      throw new Error('Offline');
    });
    const p = port();
    serveAsk(setup(raw).api, p as unknown as chrome.runtime.Port);
    p.onMessage.fire({ nope: true });
    p.onMessage.fire({
      question: 'Why?',
      context: { title: 't', url: 'u', text: 'x', selection: false },
    });
    await vi.waitFor(() =>
      expect(p.postMessage).toHaveBeenCalledWith({ type: 'error', message: 'Offline' }),
    );
    expect(p.postMessage).toHaveBeenCalledTimes(1);
  });

  it('stops the question before when a new one comes', async () => {
    const signals: AbortSignal[] = [];
    const raw = vi.fn(
      (_url: string, init: RequestInit) =>
        new Promise<Response>(() => {
          signals.push(init.signal!);
        }),
    );
    const p = port();
    serveAsk(setup(raw as unknown as Api['raw']).api, p as unknown as chrome.runtime.Port);
    p.onMessage.fire({
      question: 'One?',
      context: { title: 't', url: 'u', text: 'x', selection: false },
    });
    await vi.waitFor(() => expect(signals).toHaveLength(1));
    p.onMessage.fire({
      question: 'Two?',
      context: { title: 't', url: 'u', text: 'x', selection: false },
    });
    await vi.waitFor(() => expect(signals).toHaveLength(2));
    expect(signals[0]!.aborted).toBe(true);
    expect(signals[1]!.aborted).toBe(false);
  });
});
