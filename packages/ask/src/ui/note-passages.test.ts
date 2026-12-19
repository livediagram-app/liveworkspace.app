import { describe, expect, it } from 'vitest';
import { ASK_MAX_ONE_PASSAGE_CHARS, ASK_MAX_PASSAGE_CHARS } from '../limits';
import type { AskPassage } from '../passages';
import { heldChars, notePassages, type NoteSource } from './note-passages';

const note = (id: string, text: string): NoteSource => ({
  id,
  tabId: 't',
  tabName: 'Deck',
  title: `Slide ${id}`,
  text,
});
const held = (chars: number, count = 1): AskPassage[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `h${i}`,
    tabId: 't',
    tabName: 'Deck',
    elementId: `e${i}`,
    kind: 'Shape',
    title: 'x',
    text: 'x'.repeat(chars),
  }));
const total = (passages: readonly AskPassage[]) => passages.reduce((n, p) => n + p.text.length, 0);

describe('notePassages', () => {
  it('makes a passage of each slide with notes, whole when they fit', () => {
    const out = notePassages([note('1', ' First words '), note('2', 'Second')]);
    expect(out).toEqual([
      {
        id: 't:notes:1',
        tabId: 't',
        tabName: 'Deck',
        elementId: null,
        kind: 'Speaker Notes',
        title: 'Slide 1',
        text: 'First words',
      },
      expect.objectContaining({ id: 't:notes:2', text: 'Second' }),
    ]);
  });

  it('gives nothing for a deck without notes', () => {
    expect(notePassages([])).toEqual([]);
    expect(notePassages([note('1', '   '), note('2', '')])).toEqual([]);
  });

  it('cuts one slide to a passage’s bound', () => {
    const [only] = notePassages([note('1', 'a'.repeat(5000))]);
    expect(only!.text).toHaveLength(ASK_MAX_ONE_PASSAGE_CHARS);
  });

  it('trims long notes evenly over the budget, short ones keeping every word', () => {
    const notes = [
      note('short', 'brief'),
      ...Array.from({ length: 30 }, (_, i) => note(`l${i}`, 'w'.repeat(2000))),
    ];
    const out = notePassages(notes);
    expect(total(out)).toBeLessThanOrEqual(ASK_MAX_PASSAGE_CHARS);
    expect(out[0]!.text).toBe('brief');
    const longs = out.slice(1).map((p) => p.text.length);
    expect(Math.max(...longs) - Math.min(...longs)).toBeLessThanOrEqual(1);
    expect(longs[0]).toBeGreaterThan(700);
  });

  it('shares only what the element passages leave, and never less than a quarter', () => {
    const notes = Array.from({ length: 10 }, (_, i) => note(`${i}`, 'n'.repeat(2000)));
    const elements = held(2000, 8); // 16,000 held, 8,000 left
    expect(total(notePassages(notes, elements))).toBeLessThanOrEqual(8000);
    expect(total(notePassages(notes, held(2000, 12)))).toBe(ASK_MAX_PASSAGE_CHARS / 4);
  });

  it('counts held passages cut to a passage’s bound', () => {
    expect(heldChars(held(5000, 2))).toBe(2 * ASK_MAX_ONE_PASSAGE_CHARS);
  });

  it('leaves out a note the budget has no room for', () => {
    const many = Array.from({ length: 30_000 }, (_, i) => note(`${i}`, 'ab'));
    expect(notePassages(many).length).toBeLessThan(30_000);
  });
});
