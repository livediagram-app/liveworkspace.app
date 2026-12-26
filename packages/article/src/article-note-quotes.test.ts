import { describe, expect, it } from 'vitest';
import {
  NOTE_ANCHOR_MAX,
  noteAnchorTexts,
  noteQuoteLabel,
  withNoteQuotes,
} from './article-note-quotes';

// A margin note's rows are titled by the words it is on, never "Untitled" (livedocuments' and liveknowledge's
// docs/specs/007-editor/article-pages.md "Its name").

const note = (id: string) => ({ id, type: 'article-note' });
const box = (id: string) => ({ id, type: 'shape' });
const row = (elementId: string, elementLabel = 'Untitled') => ({ elementId, elementLabel });
const writing = (runs: object[]) => ({
  'art-1': { blocks: [{ id: 'b1', type: 'paragraph', runs }] },
});

describe('withNoteQuotes', () => {
  it('quotes the words on a note’s thread and action', () => {
    const rows = { threads: [row('n1')], actions: [row('n1')] };
    const out = withNoteQuotes(rows, [note('n1')], () =>
      writing([{ text: 'Revenue grew this ' }, { text: 'quarter', note: 'n1' }]),
    );
    expect(out.threads[0]!.elementLabel).toBe('“quarter”');
    expect(out.actions[0]!.elementLabel).toBe('“quarter”');
  });

  it('cuts long words to a title', () => {
    const out = withNoteQuotes({ threads: [row('n1')], actions: [] }, [note('n1')], () =>
      writing([{ text: 'word '.repeat(40), note: 'n1' }]),
    );
    const label = out.threads[0]!.elementLabel;
    expect(label.length).toBeLessThanOrEqual(82);
    expect(label.endsWith('…”')).toBe(true);
  });

  it('leaves a detached note and a labelled element as they are, and reads no writing without a note', () => {
    const rows = { threads: [row('n1'), row('b1', 'Card')], actions: [] };
    const out = withNoteQuotes(rows, [note('n1'), box('b1')], () => writing([{ text: 'gone' }]));
    expect(out.threads.map((t) => t.elementLabel)).toEqual(['Untitled', 'Card']);
    const plain = { threads: [row('b1', 'Card')], actions: [] };
    const read = () => {
      throw new Error('read the writing');
    };
    expect(withNoteQuotes(plain, [box('b1')], read)).toBe(plain);
  });
});

describe('noteAnchorTexts and noteQuoteLabel', () => {
  it('joins a note’s runs across formatting, and has no title for blank words', () => {
    const quotes = noteAnchorTexts(
      writing([
        { text: 'twelve ', note: 'n1' },
        { text: 'percent', note: 'n1', bold: true },
      ]),
    );
    expect(noteQuoteLabel(quotes.get('n1'))).toBe('“twelve percent”');
    expect(noteQuoteLabel('   ')).toBeUndefined();
    expect(noteQuoteLabel(undefined)).toBeUndefined();
  });
});

it('cuts a note’s words before an emoji it cannot hold whole, and takes none after it', () => {
  const words = 'x'.repeat(NOTE_ANCHOR_MAX - 1);
  const runs = [
    { text: `${words}🚀`, note: 'n' },
    { text: 'later', note: 'n' },
  ];
  expect(noteAnchorTexts({ a: { blocks: [{ runs }] } }).get('n')).toBe(words);
});
