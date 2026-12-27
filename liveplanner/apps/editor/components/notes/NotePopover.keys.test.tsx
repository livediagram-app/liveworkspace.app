// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { isInMenuSurface } from '@liveworkspace/ui';
import { NotePopover } from './NotePopover';

// docs/specs/009-elements/rich-text-notes.md "Keys".

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

afterEach(() => {
  cleanup();
  document.body.innerHTML = '';
});

function open({ readOnly = false } = {}) {
  const box = document.createElement('div');
  box.setAttribute('data-element-id', 'e1');
  document.body.appendChild(box);
  const onCommit = vi.fn();
  const onClose = vi.fn();
  render(
    <NotePopover
      elementId="e1"
      initial="old words"
      onCommit={onCommit}
      onClose={onClose}
      readOnly={readOnly}
    />,
  );
  return { onCommit, onClose };
}

const text = () => screen.getByRole('textbox', { name: 'Note' });
const button = (name: string) => screen.getByRole('button', { name });
const caretOffset = () => window.getSelection()!.getRangeAt(0).startOffset;

function typeThenFocus(name: string) {
  text().textContent = 'typed words';
  const range = document.createRange();
  range.setStart(text().firstChild!, 5);
  range.collapse(true);
  window.getSelection()!.removeAllRanges();
  window.getSelection()!.addRange(range);
  fireEvent.input(text());
  button(name).focus();
}

it.each(['Bold', 'Link', 'Delete note'])(
  'goes back to the text from %s on Escape, with what was typed and its caret',
  (name) => {
    const { onCommit, onClose } = open();
    typeThenFocus(name);
    window.getSelection()!.removeAllRanges();
    const heard = vi.fn();
    window.addEventListener('keydown', (e) => void heard(e.defaultPrevented), { once: true });
    fireEvent.keyDown(button(name), { key: 'Escape' });
    expect(document.activeElement).toBe(text());
    expect(text().textContent).toBe('typed words');
    expect(caretOffset()).toBe(5);
    // Claimed, so the canvas does not also drop its selection.
    expect(heard).toHaveBeenCalledWith(true);
    expect(onClose).not.toHaveBeenCalled();
    expect(onCommit).not.toHaveBeenCalled();
  },
);

it.each([
  [
    'Escape in it',
    () => fireEvent.keyDown(screen.getByLabelText('Link address'), { key: 'Escape' }),
  ],
  ['Escape on a button', () => fireEvent.keyDown(button('Bold'), { key: 'Escape' })],
  ['its button again', () => fireEvent.click(button('Link'))],
  [
    'an address applied',
    () => {
      fireEvent.change(screen.getByLabelText('Link address'), { target: { value: 'example.com' } });
      fireEvent.keyDown(screen.getByLabelText('Link address'), { key: 'Enter' });
    },
  ],
])('puts focus back in the text when the link field closes: %s', (_how, close) => {
  const { onClose } = open();
  fireEvent.click(button('Link'));
  expect(document.activeElement).toBe(screen.getByLabelText('Link address'));
  close();
  expect(screen.queryByLabelText('Link address')).toBeNull();
  expect(document.activeElement).toBe(text());
  expect(onClose).not.toHaveBeenCalled();
});

it('closes a read-only note on Escape', () => {
  const { onClose } = open({ readOnly: true });
  fireEvent.keyDown(document.body, { key: 'Escape' });
  expect(onClose).toHaveBeenCalledOnce();
});

it('holds the canvas shortcuts off while focus is on one of its buttons', () => {
  open();
  expect(isInMenuSurface(button('Bold'))).toBe(true);
});
