import { describe, expect, it } from 'vitest';
import type { AskOutcome } from '@/lib/api/knowledge-ask';
import { noDraftReason } from './useDraftPage';

// docs/specs/030-knowledgebase/insights.md "No draft, no page" (Work Tracker 1884).
const done = (text: string, sources: number, gaps: string[] = []): AskOutcome =>
  ({
    type: 'done',
    text,
    sources: Array.from({ length: sources }, () => ({})),
    notUsed: [],
    gaps,
    model: 'm',
    provider: 'built-in',
  }) as unknown as AskOutcome;
const on = { hasAi: true, aiOn: true, askOff: null };

describe('why a question has no draft', () => {
  it('says AI is off, Offline, signed out or not set up, before any answer', () => {
    expect(noDraftReason(null, { ...on, aiOn: false })).toBe('AI is turned off for your account.');
    expect(noDraftReason(null, { ...on, askOff: 'offline' })).toBe(
      'AI does not write in a knowledgebase kept in this browser.',
    );
    expect(noDraftReason(null, { ...on, askOff: 'signed-out' })).toBe(
      'Sign in to have AI write a draft.',
    );
    expect(noDraftReason(null, { ...on, hasAi: false })).toBe('No AI is set up here to write one.');
    expect(noDraftReason(null, on)).toBe('No AI is set up here to write one.');
  });

  it('says a failed call in its own words, and an answer with nothing to draft from', () => {
    expect(noDraftReason({ type: 'error', kind: 'x', message: 'Try later.' }, on)).toBe(
      'The draft could not be written. Try later.',
    );
    expect(noDraftReason(done('  ', 1), on)).toBe('The pages hold nothing to draft it from.');
    expect(noDraftReason(done('Nothing covers it.', 0, ['who approves']), on)).toBe(
      'The pages hold nothing to draft it from.',
    );
  });

  it('drafts from an answer citing a page, or one naming no gap', () => {
    expect(noDraftReason(done('The release manager [1].', 1, ['x']), on)).toBeNull();
    expect(noDraftReason(done('The release manager.', 0), on)).toBeNull();
  });
});
