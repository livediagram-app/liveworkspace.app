// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AskOutcome } from '@/lib/api/knowledge-ask';
import { askConversationFor, recentQuestionsStore, resetAskSession } from './ask-session-store';
import { readRecentQuestions, writeRecentQuestions } from './recent-questions';

// docs/specs/030-knowledgebase/search-and-ask.md "The Ask view": what a chat keeps in this browser.
const wire = vi.hoisted(() => ({
  delta: (_text: string) => {},
  answer: (_outcome: unknown) => {},
}));
vi.mock('@/lib/api/knowledge-ask', () => ({
  apiAskKnowledge: (
    _who: unknown,
    _id: string,
    _request: unknown,
    opts: { onDelta: (text: string) => void },
  ) =>
    new Promise<AskOutcome>((resolve) => {
      wire.delta = opts.onDelta;
      wire.answer = resolve as (outcome: unknown) => void;
    }),
}));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));

const who = { ownerId: 'ann', shareCode: null };
const kept = () => readRecentQuestions(localStorage, 'ann', 'kb');

beforeEach(() => localStorage.clear());
afterEach(resetAskSession);

const answered = async (question: string) => {
  const conversation = askConversationFor(who, 'kb');
  conversation.ask(question);
  wire.answer({
    type: 'done',
    text: 'On Thursdays.',
    sources: [],
    notUsed: [],
    gaps: [],
    model: 'm',
  });
  await vi.waitFor(() => expect(conversation.isStreaming()).toBe(false));
  return conversation;
};

describe('a kept chat', () => {
  it('keeps what had arrived of an answer stopped, or left for a new question', () => {
    const conversation = askConversationFor(who, 'kb');
    conversation.ask('When do we release?');
    wire.delta('On Thurs');
    conversation.stop();
    expect(kept()[0]!.turns).toMatchObject([{ status: 'stopped', text: 'On Thurs' }]);
    conversation.ask('And who approves?');
    wire.delta('Priya');
    conversation.reset();
    expect(kept()[0]!.turns).toMatchObject([
      { text: 'On Thurs' },
      { status: 'stopped', text: 'Priya' },
    ]);
  });

  it('keeps a rating, without counting as asked in again', async () => {
    const conversation = await answered('When do we release?');
    const askedAt = kept()[0]!.askedAt;
    const turn = conversation.getTurns()[0]!.id;
    vi.spyOn(Date, 'now').mockReturnValue(askedAt + 60_000);
    conversation.setFeedback(turn, 'helpful');
    expect(kept()[0]).toMatchObject({ askedAt, turns: [{ feedback: 'helpful' }] });
    vi.restoreAllMocks();
  });

  it('leaves the chats another browser tab kept since', async () => {
    await answered('Ours');
    writeRecentQuestions(localStorage, 'ann', 'kb', [
      { id: 'other', question: 'Theirs', askedAt: 1 },
      ...kept(),
    ]);
    askConversationFor(who, 'kb').reset();
    await answered('Ours again');
    expect(kept().map((row) => row.question)).toEqual(['Ours again', 'Theirs', 'Ours']);
    expect(recentQuestionsStore.get(who, 'kb')).toHaveLength(3);
  });
});
