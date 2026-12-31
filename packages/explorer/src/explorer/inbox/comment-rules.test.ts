import { describe, expect, it } from 'vitest';
import type { InboxThread } from '@liveworkspace/index-client';
import { cardOn, rowOn, threadMentioner, threadSigner } from './comment-rules';

// liveworkspace/docs/specs/004-index/one-explorer.md "Who and what a row says" (Work Tracker 2144).

const ME = 'user_me';
const row = (over: Partial<InboxThread> = {}) =>
  ({
    itemTitle: 'Launch',
    card: null,
    commentCount: 2,
    latestAuthorId: 'user_ada',
    latestAuthorName: 'Ada King',
    latestAuthorColor: '#f97316',
    ...over,
  }) as InboxThread;

describe('who wrote it', () => {
  it('is the assistant, You, the person, else someone', () => {
    expect(threadSigner(row({ latestAgent: 'Claude Code' }), ME)).toBe('Claude Code');
    expect(threadSigner(row({ latestAgent: 'Claude Code', latestAuthorId: ME }), ME)).toBe(
      'Claude Code',
    );
    expect(threadSigner(row({ latestAuthorId: ME }), ME)).toBe('You');
    expect(threadSigner(row(), ME)).toBe('Ada King');
    expect(threadSigner(row({ latestAuthorName: '' }), ME)).toBe('Someone');
    expect(threadSigner(row({ latestAuthorName: '' }), null, 'A teammate')).toBe('A teammate');
  });
});

describe('who mentioned the reader', () => {
  const cy = { id: 'user_cy', name: 'Cy Long' };

  it('stays who did, whoever wrote after, an assistant included', () => {
    expect(threadMentioner(row({ mentionedBy: cy }), ME)).toBe('Cy Long');
    expect(threadMentioner(row({ mentionedBy: cy, latestAgent: 'Claude' }), ME)).toBe('Cy Long');
    expect(threadMentioner(row({ mentionedBy: cy, latestAuthorId: ME }), ME)).toBe('Cy Long');
  });

  it('is the assistant when its comment did', () => {
    const agent = { ...cy, agent: 'Claude Code' };
    expect(threadMentioner(row({ mentionedBy: agent }), ME)).toBe('Claude Code');
  });

  it('reads a row pushed before a mention said its assistant, only where it is sure', () => {
    const ada = { id: 'user_ada', name: 'Ada King' };
    const own = { mentionedBy: ada, latestAgent: 'Claude' };
    expect(threadMentioner(row({ ...own, commentCount: 1 }), ME)).toBe('Claude');
    // Ada may have mentioned them herself, her assistant replying after.
    expect(threadMentioner(row(own), ME)).toBe('Ada King');
    expect(threadMentioner(row({ latestAgent: 'Claude', latestAuthorId: ME }), ME)).toBe('Claude');
  });

  it('falls back to the latest author, never the reader', () => {
    expect(threadMentioner(row(), ME)).toBe('Ada King');
    expect(threadMentioner(row({ latestAuthorId: ME }), ME)).toBe('Someone');
    const self = { mentionedBy: { id: ME, name: 'Me' } };
    expect(threadMentioner(row(self), ME)).toBe('Ada King');
    expect(threadMentioner(row({ ...self, latestAuthorId: ME }), ME)).toBe('Someone');
  });
});

describe('what it is on', () => {
  const card = {
    key: 12,
    ref: 'WI-12',
    type: 'task',
    typeLabel: 'Task',
    title: 'Fix',
    board: null,
  };

  it('is the card, else the file', () => {
    expect(cardOn({ card })).toBe('WI-12 Fix');
    expect(cardOn({ card: null })).toBeNull();
    expect(rowOn(row({ card }))).toBe('WI-12 Fix');
    expect(rowOn(row())).toBe('Launch');
    expect(rowOn(row({ itemTitle: '' }))).toBe('Untitled');
  });
});
