import { describe, expect, it } from 'vitest';
import { maybeMade, newAskAttempts, newAttempt, readAttempt } from './attempt';
import { readDiagramSendAsk } from './diagram-sends';
import { readDocumentSendAsk } from './document-sends';
import { IndexError } from './index-error';
import { readCallSummaryAsk, readItemCallAsk } from './item-calls';
import { readPlanViewAsk } from './plan-diagrams';
import { readWriteUpAsk } from './write-up';

// One attempt of a send (liveworkspace/docs/specs/004-index/send-to.md "Trying again").

const ID = '0d5f1f0e-7c1b-4a55-9b1e-1a2b3c4d5e6f';

describe('newAttempt', () => {
  it('keeps one id until it is done, then mints another', () => {
    let n = 0;
    const attempt = newAttempt(() => `id-${(n += 1)}`);
    expect(attempt.begun()).toBe(false);
    expect([attempt.id(), attempt.id()]).toEqual(['id-1', 'id-1']);
    expect(attempt.begun()).toBe(true);
    attempt.done();
    expect(attempt.begun()).toBe(false);
    expect(attempt.id()).toBe('id-2');
    expect(readAttempt(newAttempt().id())).not.toBeNull();
  });
});

describe('maybeMade', () => {
  it('is no for a refusal alone', () => {
    expect(maybeMade(new IndexError(404, 'not_found'))).toBe(false);
    expect(maybeMade(new IndexError(503, 'unavailable'))).toBe(true);
    expect(maybeMade(new Error('timeout'))).toBe(true);
  });
});

describe('an ask’s attempt', () => {
  const graph = { nodes: [{ id: 'a', label: 'A' }], edges: [] };
  const source = { app: 'liveknowledge', itemId: 'kb', tabId: 't', elementId: 'e', label: 'L' };
  it.each([
    ['a document', readDocumentSendAsk, { kind: 'slides', name: 'Deck', sourceId: 'S' }],
    ['a diagram', readDiagramSendAsk, { name: 'Map', graph, source }],
    ['a plan view', readPlanViewAsk, { board: 'b', name: 'View' }],
    ['a write-up', readWriteUpAsk, { knowledgebase: 'kb', title: 'T', body: 'B' }],
    ['a call’s summary', readCallSummaryAsk, { knowledgebase: 'kb', title: 'T', body: 'B' }],
    ['a call', readItemCallAsk, {}],
    ['a call in a Space', readItemCallAsk, { space: 'lh_room' }],
    ['a Meeting', readItemCallAsk, { meeting: true, room: 'cafe' }],
  ])(
    'is read for %s, may be left out, and refuses the ask when it does not read',
    (_w, read, ask) => {
      expect(read({ ...ask, attempt: ID })).toEqual({ ...ask, attempt: ID });
      expect(read(ask)).toEqual(ask);
      for (const attempt of ['short', 5, null, 'has spaces in it, plainly'])
        expect(read({ ...ask, attempt })).toBeNull();
    },
  );
});

describe('the attempts of a one-press ask', () => {
  it('keep one id for the same words until they are made, and another for changed ones', () => {
    let n = 0;
    const attempts = newAskAttempts(() => `id-${(n += 1)}`);
    expect(attempts.id(['P1', 'kb', 'T', 'B'])).toBe('id-1');
    expect(attempts.id(['P1', 'kb', 'T', 'B'])).toBe('id-1');
    expect(attempts.id(['P1', 'kb', 'T', 'B2'])).toBe('id-2');
    attempts.done(['P1', 'kb', 'T', 'B']);
    expect(attempts.id(['P1', 'kb', 'T', 'B'])).toBe('id-3');
    expect(attempts.id(['P1', 'kb', 'T', 'B2'])).toBe('id-2');
  });
});
