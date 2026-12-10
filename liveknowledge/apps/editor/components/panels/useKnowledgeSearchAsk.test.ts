// Ask from Search in liveknowledge (docs/specs/030-knowledgebase/search-and-ask.md "Ask from Search"): the search
// panel's Ask AI mode asks this knowledgebase's Ask as a new chat, its finds are the cited passages' pages, and
// leaving the panel stops nothing (the answer goes on into the Ask view).
import { describe, expect, it, vi } from 'vitest';
import { SEARCH_ASK_WORDS } from '@liveworkspace/ask/search-ask';
import type { AskSource } from '@liveknowledge/api-schema';
import { createAskConversation, type AskTurnView } from '@/lib/knowledge-ask/ask-conversation';
import type { AskSession } from '@/components/ask/useAskSession';
import {
  KNOWLEDGE_SEARCH_ASK_WORDS,
  askThrough,
  knowledgeAskOff,
  knowledgeFind,
  knowledgeOutcome,
} from './useKnowledgeSearchAsk';

const session = (askOff: AskSession['rights']['askOff']) =>
  ({ rights: { askOff } }) as unknown as AskSession;

const source = (over: Partial<AskSource> = {}): AskSource => ({
  number: 1,
  passageId: 'p1',
  tab: 'page-1',
  title: 'Onboarding',
  headings: ['Week One'],
  text: 'Read the handbook.',
  trust: 'verified',
  firstBlock: 'b1',
  lastBlock: 'b2',
  ...over,
});

const turn = (over: Partial<AskTurnView> = {}): AskTurnView => ({
  id: 't',
  question: 'q',
  status: 'done',
  text: 'Read it [1].',
  sources: [source()],
  notUsed: [],
  gaps: [],
  model: 'claude',
  ...over,
});

describe('who may ask from Search', () => {
  it('is a signed-in session in the cloud, online', () => {
    expect(knowledgeAskOff(null, true)).toBe(SEARCH_ASK_WORDS.signedOut);
    expect(knowledgeAskOff(session('offline'), true)).toBe(KNOWLEDGE_SEARCH_ASK_WORDS.offline);
    expect(knowledgeAskOff(session('signed-out'), true)).toBe(SEARCH_ASK_WORDS.signedOut);
    expect(knowledgeAskOff(session(null), false)).toBe(SEARCH_ASK_WORDS.offline);
    expect(knowledgeAskOff(session(null), true)).toBeNull();
  });
});

describe('an answer’s finds', () => {
  it('are the cited pages, opened at the passage, and another app’s item in its app', () => {
    const page = vi.fn();
    const href = vi.fn();
    const find = knowledgeFind(source(), 'q', 'kb1', { page, href });
    expect(find).toMatchObject({
      key: 'p1:1',
      number: 1,
      label: 'Onboarding',
      kind: 'Page',
      hint: 'Week One',
    });
    find.open();
    expect(page).toHaveBeenCalledWith('page-1', 'b1');
    const item = knowledgeFind(
      source({
        headings: [],
        source: {
          app: 'livediagram',
          itemId: 'd1',
          itemName: 'Flow',
          place: { tabId: 't1' },
          readAt: 0,
        },
      }),
      'q',
      'kb1',
      { page, href },
    );
    expect(item).toMatchObject({ kind: 'Item', label: 'Flow (livediagram)' });
    expect(item.hint).toBeUndefined();
    item.open();
    expect(href.mock.calls[0]![0]).toContain('d1');
    expect(
      knowledgeFind(source({ headings: [] }), 'q', 'kb1', { page, href }).hint,
    ).toBeUndefined();
  });

  it('end as done, failed in fixed words, or cut short', () => {
    const find = (s: AskSource) => knowledgeFind(s, 'q', 'kb', { page: () => {}, href: () => {} });
    expect(knowledgeOutcome(turn({ provider: 'built-in' }), find, () => '')).toMatchObject({
      type: 'done',
      by: 'Built-In AI',
      found: [{ label: 'Onboarding' }],
    });
    expect(knowledgeOutcome(turn({ provider: 'anthropic' }), find, () => '')).toMatchObject({
      by: 'claude',
    });
    expect(knowledgeOutcome(turn({ model: '' }), find, () => '')).toMatchObject({ by: null });
    expect(
      knowledgeOutcome(
        turn({ status: 'failed', failure: 'ask_built_in_limit' }),
        find,
        () => 'Used.',
      ),
    ).toEqual({ type: 'error', kind: 'ask_built_in_limit', message: 'Used.' });
    expect(knowledgeOutcome(turn({ status: 'failed' }), find, () => 'X')).toMatchObject({
      kind: 'other',
    });
    expect(knowledgeOutcome(turn({ status: 'stopped' }), find, () => '')).toMatchObject({
      message: KNOWLEDGE_SEARCH_ASK_WORDS.cutShort,
    });
    expect(knowledgeOutcome(undefined, find, () => '')).toMatchObject({ type: 'error' });
  });
});

describe('asking through the Ask view’s conversation', () => {
  const frame = { request: (run: () => void) => (run(), 1), cancel: () => {} };

  it('starts a new chat, streams its words, and resolves when the turn ends', async () => {
    let finish!: (o: unknown) => void;
    const conversation = createAskConversation({
      frame,
      newId: () => 'turn-1',
      send: (_r, { onDelta }) => {
        onDelta('Read ');
        return new Promise((r) => (finish = r as (o: unknown) => void));
      },
    });
    conversation.ask('older question');
    const deltas: string[] = [];
    const ended = askThrough(conversation, 'where is onboarding', {
      onDelta: (t) => deltas.push(t),
      signal: new AbortController().signal,
    });
    expect(conversation.getTurns().map((t) => t.question)).toEqual(['where is onboarding']);
    finish({
      type: 'done',
      text: 'Read it [1].',
      sources: [],
      notUsed: [],
      gaps: [],
      model: 'm',
      provider: 'built-in',
    });
    const done = await ended;
    expect(done?.status).toBe('done');
    expect(deltas.join('')).toContain('Read');
  });

  it('asks nothing it cannot, and leaving stops watching but not the answer', async () => {
    const conversation = createAskConversation({
      frame,
      send: () => new Promise(() => {}),
    });
    expect(
      await askThrough(conversation, '   ', {
        onDelta: () => {},
        signal: new AbortController().signal,
      }),
    ).toBeUndefined();
    const leave = new AbortController();
    const asked = askThrough(conversation, 'q', { onDelta: () => {}, signal: leave.signal });
    leave.abort();
    await expect(asked).rejects.toBeDefined();
    expect(conversation.isStreaming()).toBe(true);
  });
});
