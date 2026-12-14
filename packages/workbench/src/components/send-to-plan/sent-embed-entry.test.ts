// @vitest-environment jsdom
// What a send from an article's writing made, embedded back under its words (liveworkspace/docs/specs/004-index/
// send-to-plan.md "The selection menu", Work Tracker 1619): the app's entry, what a send hands its dialog, the block
// the words end in, and the embed's choice.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../lib/index-client', () => ({ indexClient: {} }));

import {
  endBlockOf,
  sendArticleWords,
  sendArticleWordsToDiagram,
  type PickDoc,
} from './article-send-dom';
import {
  sentEmbedChoice,
  sentEmbedOf,
  setSentEmbedEntry,
  type SentTarget,
} from './sent-embed-entry';
import { setSendSource } from './send-store';
import { onSendToPlan, setSendHere, type SendRequest } from './send-to-plan-entry';
import {
  onSendToDiagram,
  setDiagramDrafter,
  type DiagramSendRequest,
} from '../send-to-diagram/send-to-diagram-entry';

const TARGET: SentTarget = { item: { app: 'liveplanner', itemId: 'P' }, name: 'Launch' };

// Three top-level blocks, a position a character: b1 0 to 9, a boundary at 10, b2 11 to 19 (its first character at
// 11), a boundary at 20, b3 21 to 29. Depth 0 on a boundary.
const DOC: PickDoc = {
  content: { size: 30 },
  resolve: (pos: number) => {
    const at = pos === 10 || pos === 20 ? null : pos < 10 ? 'b1' : pos < 20 ? 'b2' : 'b3';
    const start = at === 'b1' ? 0 : at === 'b2' ? 11 : 21;
    return { depth: at ? 1 : 0, parentOffset: pos - start, node: () => ({ attrs: { id: at } }) };
  },
};

describe('the block the words end in', () => {
  it('is the block holding their last character', () => {
    expect(endBlockOf(DOC, 5, 'b1')).toBe('b1');
    expect(endBlockOf(DOC, 15, 'b1')).toBe('b2');
    expect(endBlockOf(DOC, 25, 'b1')).toBe('b3');
  });

  it('is the block before one the words reach only the start of (a triple-click)', () => {
    expect(endBlockOf(DOC, 11, 'b1')).toBe('b1');
    expect(endBlockOf(DOC, 21, 'b1')).toBe('b2');
  });

  it('keeps the start where the end names no block, or is out of the writing', () => {
    expect(endBlockOf(DOC, 10, 'b1')).toBe('b1');
    expect(endBlockOf(DOC, 99, 'b1')).toBe('b3');
    const flat: PickDoc = {
      content: { size: 40 },
      resolve: () => ({ depth: 1, parentOffset: 0, node: () => ({ attrs: { id: 'b9' } }) }),
    };
    // A block whose start the walk back never leaves: the block itself.
    expect(endBlockOf(flat, 30, 'b1')).toBe('b9');
  });
});

describe('the entry', () => {
  let plans: SendRequest[] = [];
  let diagrams: DiagramSendRequest[] = [];
  let stops: (() => void)[] = [];
  beforeEach(() => {
    plans = [];
    diagrams = [];
    setSendSource('K', null, { planSends: vi.fn().mockResolvedValue({ sends: [] }) });
    setSendHere({ app: 'liveknowledge', tabId: 't1' });
    setDiagramDrafter(vi.fn());
    stops = [onSendToPlan((r) => plans.push(r)), onSendToDiagram((r) => diagrams.push(r))];
  });
  afterEach(() => {
    for (const s of stops) s();
    setDiagramDrafter(null);
    setSendHere(null);
    setSendSource(null);
  });

  it('hands a send the app’s embed under the words’ last block, the start’s when they end in it', () => {
    const embed = vi.fn();
    const off = setSentEmbedEntry(embed);
    sendArticleWords({ blockId: 'b1', text: 'Book it', lastBlockId: 'b2' }, 'f1');
    plans[0]!.onSent!(TARGET);
    expect(embed).toHaveBeenLastCalledWith('f1', 'b2', TARGET);
    sendArticleWordsToDiagram({ blockId: 'b1', text: 'Book it' }, { flow: 'f1' });
    diagrams[0]!.onSent!(TARGET);
    expect(embed).toHaveBeenLastCalledWith('f1', 'b1', TARGET);
    off();
  });

  it('hands nothing without an entry, a writing or a block', () => {
    sendArticleWords({ blockId: 'b1', text: 'Book it' }, 'f1');
    sendArticleWordsToDiagram({ blockId: 'b1', text: 'Book it' }, { flow: 'f1' });
    expect(plans[0]!.onSent).toBeUndefined();
    expect(diagrams[0]!.onSent).toBeUndefined();
    const off = setSentEmbedEntry(vi.fn());
    expect(sentEmbedOf(undefined, 'b1')).toBeUndefined();
    expect(sentEmbedOf('f1', '')).toBeUndefined();
    expect(sentEmbedOf('f1', 'b1')).toBeTypeOf('function');
    off();
    expect(sentEmbedOf('f1', 'b1')).toBeUndefined();
  });

  it('keeps a later entry when an earlier one unregisters', () => {
    const first = setSentEmbedEntry(vi.fn());
    const later = vi.fn();
    const off = setSentEmbedEntry(later);
    first();
    sentEmbedOf('f1', 'b1')!(TARGET);
    expect(later).toHaveBeenCalled();
    off();
  });
});

describe('the embed’s choice', () => {
  it('is the file’s link, its name within the cap, and its tab', () => {
    expect(sentEmbedChoice(TARGET)).toEqual({
      liveItem: { app: 'liveplanner', itemId: 'P' },
      liveName: 'Launch',
    });
    const tab = { id: 'tab-1', name: 'Flow' };
    expect(sentEmbedChoice({ item: { app: 'livediagram', itemId: 'D' }, name: '  ', tab })).toEqual(
      { liveItem: { app: 'livediagram', itemId: 'D' }, liveName: 'Untitled', liveTab: tab },
    );
    expect(sentEmbedChoice({ ...TARGET, name: 'x'.repeat(300) }).liveName).toHaveLength(200);
  });
});
