import { describe, expect, it, vi } from 'vitest';
import type { IndexClient, Item } from '@liveworkspace/index-client';
import type { AskOutcome, AskSend } from '../ui/ask-client';
import {
  FIND_CANDIDATES_MAX,
  FIND_ITEMS_PER_WORD,
  SEARCH_ASK_WORDS,
  findDoor,
  findPassages,
  findWords,
  foundOf,
  gatherCandidates,
  indexFinder,
  itemCandidate,
  type SearchAskCandidate,
} from './find';

const thing = (key: string, over: Partial<SearchAskCandidate> = {}): SearchAskCandidate => ({
  key,
  label: key.toUpperCase(),
  kind: 'Folder',
  open: vi.fn(),
  ...over,
});

const item = (id: string, over: Partial<Item> = {}): Item =>
  ({
    id,
    app: 'liveplanner',
    title: `Plan ${id}`,
    trashedAt: null,
    sharedVia: null,
    ...over,
  }) as Item;

const done = (
  sources: { id: string; number: number }[],
  over: Partial<Extract<AskOutcome, { type: 'done' }>> = {},
): Extract<AskOutcome, { type: 'done' }> => ({
  type: 'done',
  text: 'It is [1].',
  sources: sources.map((s) => ({
    ...s,
    tabId: 'search',
    tabName: '',
    elementId: null,
    kind: '',
    title: '',
    text: '',
  })),
  provider: 'built-in',
  model: '@cf/model',
  ...over,
});

describe('the words a question from Search is searched by', () => {
  it('are its content words, the longest first, at most four', () => {
    expect(findWords('where is the onboarding plan for design reviews and hiring')).toEqual([
      'onboarding',
      'reviews',
      'design',
      'hiring',
    ]);
  });

  it('are its own words when it has no content words, each once', () => {
    expect(findWords('  UX q3 ux ')).toEqual(['ux', 'q3']);
    expect(findWords('   ')).toEqual([]);
  });
});

describe('the passages a question from Search sends', () => {
  it('say what each thing is, its name and where it is, cut to the label bounds', () => {
    const long = 'x'.repeat(300);
    expect(
      findPassages([
        thing('folder:f1', { label: 'Designs', hint: 'in Studio' }),
        thing('help:h1', { label: long, kind: 'Help Article' }),
      ]),
    ).toEqual([
      {
        id: 'folder:f1',
        tabId: 'search',
        tabName: 'in Studio',
        elementId: null,
        kind: 'Folder',
        title: 'Designs',
        text: 'Folder: Designs (in Studio)',
      },
      {
        id: 'help:h1',
        tabId: 'search',
        tabName: 'Help Article',
        elementId: null,
        kind: 'Help Article',
        title: 'x'.repeat(200),
        text: `Help Article: ${long}`,
      },
    ]);
  });
});

describe('what Ask from Search may look through', () => {
  it('is the host’s lists for the whole question, then each word, then the index, once each and bounded', async () => {
    const local = vi.fn((words: string) =>
      words === 'onboarding plan' ? [thing('a'), thing('b')] : [thing('b'), thing(`w:${words}`)],
    );
    const index = vi.fn(async (word: string) => [thing(`i:${word}`), thing('a')]);
    const signal = new AbortController().signal;
    const got = await gatherCandidates(' onboarding plan ', { local, index }, signal);
    expect(got.map((c) => c.key)).toEqual([
      'a',
      'b',
      'w:onboarding',
      'w:plan',
      'i:onboarding',
      'i:plan',
    ]);
    expect(index).toHaveBeenCalledWith('onboarding', signal);
  });

  it('leaves out an index search that fails, and works with no index', async () => {
    const signal = new AbortController().signal;
    const failing = await gatherCandidates(
      'plan',
      { local: () => [], index: async () => Promise.reject(new Error('down')) },
      signal,
    );
    expect(failing).toEqual([]);
    expect(
      (await gatherCandidates('plan', { local: () => [thing('a')], index: null }, signal)).map(
        (c) => c.key,
      ),
    ).toEqual(['a']);
  });

  it('stops at its bound', async () => {
    const many = Array.from({ length: FIND_CANDIDATES_MAX + 10 }, (_, i) => thing(`k${i}`));
    const got = await gatherCandidates('plan', { local: () => many }, new AbortController().signal);
    expect(got).toHaveLength(FIND_CANDIDATES_MAX);
  });
});

describe('the index’s items as things to find', () => {
  it('name the app’s noun and the app, and open through the host', () => {
    const open = vi.fn();
    const c = itemCandidate(item('p1'), open);
    expect(c).toMatchObject({
      key: 'item:p1',
      label: 'Plan p1',
      kind: 'Plan',
      hint: 'in liveplanner',
    });
    c.open();
    expect(open).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1' }));
    expect(itemCandidate(item('x', { app: 'other' as Item['app'], title: '' }), open)).toEqual({
      key: 'item:x',
      label: 'Untitled',
      kind: 'Item',
      open: expect.any(Function),
    });
  });

  it('come from the index’s search view, one app’s or every app’s, never the trashed', async () => {
    const listItems = vi.fn(async () => ({
      items: [item('a'), item('b', { trashedAt: 1 }), item('c')],
    }));
    const client = { listItems } as unknown as IndexClient;
    const signal = new AbortController().signal;
    const every = await indexFinder(client, null, () => {})('plan', signal);
    expect(every.map((c) => c.key)).toEqual(['item:a', 'item:c']);
    expect(listItems).toHaveBeenCalledWith(
      { view: 'search', q: 'plan', limit: FIND_ITEMS_PER_WORD },
      { signal },
    );
    await indexFinder(client, 'livediagram', () => {})('plan', signal);
    expect(listItems).toHaveBeenLastCalledWith(
      { view: 'search', q: 'plan', limit: FIND_ITEMS_PER_WORD, app: 'livediagram' },
      { signal },
    );
  });
});

describe('an answer’s finds', () => {
  it('are the cited things in the order cited, under the numbers shown', () => {
    const found = foundOf(
      done([
        { id: 'b', number: 1 },
        { id: 'gone', number: 2 },
        { id: 'a', number: 3 },
      ]),
      [thing('a'), thing('b')],
    );
    expect(found.map((f) => [f.key, f.number])).toEqual([
      ['b', 1],
      ['a', 3],
    ]);
  });
});

describe('a panel’s door to the Ask route', () => {
  const sources = { local: () => [thing('a'), thing('b')] };

  it('sends what may be looked through, as a find, on the person’s choice of AI', async () => {
    const send = vi.fn<AskSend>(async (_body, { onDelta }) => {
      onDelta('It is ');
      return done([{ id: 'b', number: 1 }]);
    });
    const door = findDoor({
      unavailable: null,
      sources,
      loadSend: async () => send,
      ai: () => 'built-in',
    });
    const onDelta = vi.fn();
    const outcome = await door.ask(' where ', { onDelta, signal: new AbortController().signal });
    expect(send.mock.calls[0]![0]).toMatchObject({
      question: 'where',
      purpose: 'find',
      ai: 'built-in',
      passages: [{ id: 'a' }, { id: 'b' }],
    });
    expect(onDelta).toHaveBeenCalledWith('It is ');
    expect(outcome).toMatchObject({ type: 'done', text: 'It is [1].', by: 'Built-In AI' });
    expect(outcome.type === 'done' && outcome.found.map((f) => f.key)).toEqual(['b']);
  });

  it('names a key’s model, or nothing, as what answered, and sends no choice for the key', async () => {
    const send = vi.fn<AskSend>(async () =>
      done([], { provider: 'anthropic', model: 'Claude Fable 5.2' }),
    );
    const door = findDoor({
      unavailable: null,
      sources,
      loadSend: async () => send,
      ai: () => 'key',
    });
    const signal = new AbortController().signal;
    expect(await door.ask('x', { onDelta: () => {}, signal })).toMatchObject({
      by: 'Claude Fable 5.2',
    });
    expect(send.mock.calls[0]![0]).not.toHaveProperty('ai');
    send.mockResolvedValueOnce(done([], { provider: 'openai', model: '' }));
    const bare = findDoor({ unavailable: null, sources, loadSend: async () => send });
    expect(await bare.ask('x', { onDelta: () => {}, signal })).toMatchObject({ by: null });
  });

  it('hands on a refusal in its own words', async () => {
    const door = findDoor({
      unavailable: null,
      sources,
      loadSend: async () => async () => ({
        type: 'error',
        kind: 'ask_built_in_limit',
        message: 'Used.',
      }),
    });
    expect(
      await door.ask('x', { onDelta: () => {}, signal: new AbortController().signal }),
    ).toEqual({ type: 'error', kind: 'ask_built_in_limit', message: 'Used.' });
  });

  it('sends nothing when nothing could be looked through, and stops once aborted', async () => {
    const loadSend = vi.fn();
    const door = findDoor({ unavailable: 'Why.', sources: { local: () => [] }, loadSend });
    expect(door.unavailable).toBe('Why.');
    expect(
      await door.ask(' zz ', { onDelta: () => {}, signal: new AbortController().signal }),
    ).toEqual({ type: 'error', kind: 'nothing', message: SEARCH_ASK_WORDS.nothing('zz') });
    const aborted = new AbortController();
    aborted.abort();
    await expect(door.ask('zz', { onDelta: () => {}, signal: aborted.signal })).rejects.toThrow();
    expect(loadSend).not.toHaveBeenCalled();
  });
});
