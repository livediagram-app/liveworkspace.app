// @vitest-environment jsdom
// docs/specs/007-editor/ai-text-actions.md "Where it shows" (a speaker note card): plain text a line a block, the
// selection changed (or the whole card), written only when the card still reads as it did.
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NOTE_CARD_TEXT_MAX } from '@livedocuments/document';
import { setAiOff } from '@liveworkspace/settings-ui/ai-enabled';
import { AI_TEXT_WORDS } from '@/components/ai-text/ai-text-words';
import {
  NoteCardAiButton,
  noteBlocksToText,
  noteCardAiSurface,
  noteTextToBlocks,
} from './NoteCardAi';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

afterEach(() => {
  cleanup();
  setAiOff(false);
});

describe('note card AI with and without No AI', () => {
  it('hides its button while the person has No AI on, and shows it again with AI', async () => {
    render(<NoteCardAiButton open={false} onToggle={() => {}} />);
    expect(await screen.findByRole('button', { name: AI_TEXT_WORDS.button })).toBeTruthy();
    act(() => setAiOff(true));
    expect(screen.queryByRole('button', { name: AI_TEXT_WORDS.button })).toBeNull();
    act(() => setAiOff(false));
    expect(await screen.findByRole('button', { name: AI_TEXT_WORDS.button })).toBeTruthy();
  });
});

const boxWith = (value: string, start: number, end: number) => {
  const el = document.createElement('textarea');
  el.value = value;
  el.setSelectionRange(start, end);
  return { current: el };
};

describe('note card AI text', () => {
  it('reads a line a block and writes lists back as the card would', () => {
    expect(noteTextToBlocks('one\n\ntwo')).toEqual([
      { spans: [{ text: 'one' }] },
      { spans: [] },
      { spans: [{ text: 'two' }] },
    ]);
    expect(
      noteBlocksToText([
        { spans: [{ text: 'a' }], list: 'numbered' },
        { spans: [{ text: 'b' }], list: 'numbered' },
        { spans: [{ text: 'c', marks: ['bold'] }], list: 'bullet' },
      ]),
    ).toBe('1. a\n2. b\n• c');
  });

  it('changes the selection, or the whole card when nothing is selected', () => {
    const onText = vi.fn();
    const text = 'Open with the story. Then the numbers.';
    const surface = noteCardAiSurface(boxWith(text, 0, 20), text, onText);
    const pick = surface.pick();
    if ('why' in pick) throw new Error(pick.why);
    expect(pick.blocks).toEqual([{ spans: [{ text: 'Open with the story.' }] }]);
    expect(surface.accept(pick, [{ spans: [{ text: 'Start with a story.' }] }])).toEqual({
      ok: true,
    });
    expect(onText).toHaveBeenCalledWith('Start with a story. Then the numbers.');
    const whole = noteCardAiSurface(boxWith(text, 5, 5), text, onText).pick();
    expect('why' in whole ? null : whole.at).toEqual({ start: 0, end: text.length, text });
  });

  it('never cuts an emoji in half at the card’s cap', () => {
    const onText = vi.fn();
    const surface = noteCardAiSurface(boxWith('abc', 0, 3), 'abc', onText);
    const pick = surface.pick();
    if ('why' in pick) throw new Error(pick.why);
    const words = 'x'.repeat(NOTE_CARD_TEXT_MAX - 1);
    surface.accept(pick, [{ spans: [{ text: `${words}😀` }] }]);
    expect(onText).toHaveBeenCalledWith(words);
  });

  it('refuses when the card changed meanwhile, and an empty card', () => {
    const onText = vi.fn();
    const before = noteCardAiSurface(boxWith('abc', 0, 3), 'abc', onText);
    const pick = before.pick();
    if ('why' in pick) throw new Error(pick.why);
    const after = noteCardAiSurface(boxWith('abcd', 0, 3), 'abcd', onText);
    expect(after.accept(pick, [{ spans: [{ text: 'x' }] }])).toMatchObject({ ok: false });
    expect(onText).not.toHaveBeenCalled();
    expect(noteCardAiSurface(boxWith('  ', 0, 0), '  ', onText).pick()).toEqual({
      why: 'Select some words first',
    });
  });
});
