// @vitest-environment jsdom

// liveworkspace/docs/specs/011-workbench/mention-picking.md. Each editor runs its own comment box over the shared
// suite (editor-suites mention-autocomplete-suite); this is what the hook does to the field, and when.

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useLayoutEffect, useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMentionAutocomplete, type MentionScope } from './useMentionAutocomplete';

const PRIYA = { userId: 'u-priya', memberId: 'm-priya', name: 'Priya Kaur', handle: 'priya-kaur' };
const team: MentionScope = { candidates: [{ ...PRIYA, pending: false }], available: true };

type Mention = ReturnType<typeof useMentionAutocomplete>;
const rendered = vi.fn<(now: Mention) => void>();
// The hook as the last render left it.
const mention = () => rendered.mock.lastCall![0];
const typings = vi.fn<(text: string) => void>();

function Box({
  attached = true,
  maxLength,
  scope = team,
}: {
  attached?: boolean;
  maxLength?: number;
  scope?: MentionScope;
}) {
  const [words, setWords] = useState('');
  const fieldRef = useRef<HTMLInputElement>(null);
  const gone = useRef<HTMLInputElement>(null);
  const mine = useMentionAutocomplete({
    value: words,
    setValue: setWords,
    scope,
    fieldRef: attached ? fieldRef : gone,
    unavailableHint: 'Nobody here',
  });
  useLayoutEffect(() => rendered(mine));
  return (
    <input
      aria-label="Words"
      ref={fieldRef}
      value={words}
      maxLength={maxLength}
      onChange={(e) => {
        typings(e.target.value);
        setWords(e.target.value);
        mine.onType(e);
      }}
      {...mine.bind}
      onKeyDown={(e) => void mine.onKeyDown(e)}
    />
  );
}

const field = () => screen.getByLabelText<HTMLInputElement>('Words');
const type = (value: string, caret = value.length) =>
  fireEvent.change(field(), { target: { value, selectionStart: caret, selectionEnd: caret } });
const shown = () =>
  `${field().value.slice(0, field().selectionStart!)}|${field().value.slice(field().selectionStart!)}`;

// The browser's own edit, as far as the hook sees it: the selection replaced within maxLength, then an input event.
function browserEdits() {
  const command = vi.fn((_name: string, _ui: boolean, text: string) => {
    const el = field();
    const [from, to] = [el.selectionStart!, el.selectionEnd!];
    const room = el.maxLength < 0 ? text.length : el.maxLength - (el.value.length - (to - from));
    const put = text.slice(0, room);
    const value = el.value.slice(0, from) + put + el.value.slice(to);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value);
    el.setSelectionRange(from + put.length, from + put.length);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  });
  Object.defineProperty(document, 'execCommand', { value: command, configurable: true });
  return command;
}

afterEach(() => {
  cleanup();
  typings.mockClear();
  vi.unstubAllGlobals();
  Object.defineProperty(document, 'execCommand', { value: undefined, configurable: true });
});

describe('what a pick writes', () => {
  it('is the browser’s own edit: one insert, heard as typing, with the caret after the space there was', () => {
    const command = browserEdits();
    render(<Box />);
    type('ask @pri to look', 8);
    typings.mockClear();
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(command.mock.calls).toEqual([['insertText', false, '@priya-kaur ']]);
    expect(typings.mock.calls).toEqual([['ask @priya-kaur to look']]);
    expect(shown()).toBe('ask @priya-kaur |to look');
    expect(mention().peek(field().value)).toEqual([PRIYA]);
  });

  it('puts the caret right with no frame, timer or effect to wait for, where the browser has no such edit', () => {
    const frame = vi.fn();
    vi.stubGlobal('requestAnimationFrame', frame);
    render(<Box />);
    type('ask @pri to look', 8);
    fireEvent.keyDown(field(), { key: 'Tab' });
    expect(shown()).toBe('ask @priya-kaur |to look');
    expect(frame).not.toHaveBeenCalled();
  });

  it('writes the whole handle where the field’s limit would cut the browser’s edit', () => {
    browserEdits();
    render(<Box maxLength={10} />);
    type('ask @pri');
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(shown()).toBe('ask @priya-kaur |');
  });

  it('keeps a key that landed in the field after the list was drawn', () => {
    browserEdits();
    render(<Box />);
    type('ask @pri');
    // The field is a letter ahead of the last render.
    field().value = 'ask @priy';
    field().setSelectionRange(9, 9);
    act(() => mention().pick(0));
    expect(shown()).toBe('ask @priya-kaur |');
  });

  it('writes nothing when the query has gone, the row is not there, or the field is not', () => {
    render(<Box />);
    type('ask @pri');
    act(() => mention().pick(4));
    field().setSelectionRange(2, 2);
    act(() => mention().pick(0));
    expect(field().value).toBe('ask @pri');
    cleanup();
    render(<Box attached={false} />);
    type('ask @pri');
    act(() => mention().pick(0));
    expect(field().value).toBe('ask @pri');
  });
});

describe('an input method', () => {
  it('has its composition ended before a row clicked meanwhile is written, and not otherwise', () => {
    browserEdits();
    render(<Box />);
    const blur = vi.spyOn(field(), 'blur');
    field().focus();
    fireEvent.compositionStart(field());
    type('ask @pri');
    act(() => mention().pick(0));
    expect(blur).toHaveBeenCalledOnce();
    expect(shown()).toBe('ask @priya-kaur |');
    fireEvent.compositionEnd(field());
    type('ask @pri');
    act(() => mention().pick(0));
    expect(blur).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(field());
  });
});

describe('the list', () => {
  it('says why it is empty outside a team, takes no key but Escape there, and none an input method holds', () => {
    render(<Box scope={{ candidates: [], available: false }} />);
    type('@');
    expect([mention().open, mention().hint]).toEqual([true, 'Nobody here']);
    fireEvent.keyDown(field(), { key: 'Enter' });
    expect(field().value).toBe('@');
    fireEvent.keyDown(field(), { key: 'Escape', isComposing: true });
    expect(mention().open).toBe(true);
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(mention().open).toBe(false);
  });

  it('moves with the arrows, closes on Escape, and gives back a refused comment’s picks', () => {
    render(<Box />);
    type('@');
    fireEvent.keyDown(field(), { key: 'ArrowUp' });
    fireEvent.keyDown(field(), { key: 'ArrowDown' });
    fireEvent.keyDown(field(), { key: 'a' });
    expect([mention().open, mention().highlight, mention().hint]).toEqual([true, 0, null]);
    fireEvent.keyDown(field(), { key: 'Escape' });
    expect(mention().open).toBe(false);
    act(() => mention().restore([PRIYA]));
    expect(mention().peek('over to @priya-kaur')).toEqual([PRIYA]);
    let kept: unknown;
    act(() => void (kept = mention().take('over to @priya-kaur')));
    expect([kept, mention().peek('over to @priya-kaur')]).toEqual([[PRIYA], []]);
  });
});
