// @vitest-environment jsdom
// Where the keys go when the words being typed went (site-editor.md "The next keys do nothing").
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HELD_KEYS_ATTR, holdKeys } from './hold-keys';

const box = () => document.querySelector<HTMLTextAreaElement>(`[${HELD_KEYS_ATTR}]`);
const heard = vi.fn();
afterEach(() => {
  window.dispatchEvent(new Event('pointerdown'));
  for (const type of ['keydown', 'paste', 'copy']) window.removeEventListener(type, heard);
  heard.mockClear();
  document.body.innerHTML = '';
});
const press = (key: string) =>
  box()!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

describe('the keys after the words went', () => {
  it('stay in an unseen field that opens no keyboard, and reach nothing', () => {
    for (const type of ['keydown', 'paste', 'copy']) window.addEventListener(type, heard);
    holdKeys();
    expect(document.activeElement).toBe(box());
    expect(box()!.readOnly).toBe(true);
    expect(box()!.inputMode).toBe('none');
    for (const k of ['a', 'Backspace', 'Delete', 'Enter', 'z']) press(k);
    for (const type of ['paste', 'copy']) box()!.dispatchEvent(new Event(type, { bubbles: true }));
    expect(heard).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(box());
  });

  it('go back to the editor on a pointer press, on Escape, and when something else takes the focus', () => {
    holdKeys();
    window.dispatchEvent(new Event('pointerdown'));
    expect(box()).toBeNull();
    holdKeys();
    press('Escape');
    expect(box()).toBeNull();
    const button = document.body.appendChild(document.createElement('button'));
    holdKeys();
    button.focus();
    expect(box()).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  // A read-only field leaves Backspace to the browser, and one that still goes back a page on it would leave the editor.
  it('never let Backspace leave the page', () => {
    holdKeys();
    const back = new KeyboardEvent('keydown', { key: 'Backspace', cancelable: true });
    box()!.dispatchEvent(back);
    expect(back.defaultPrevented).toBe(true);
    const tab = new KeyboardEvent('keydown', { key: 'Tab', cancelable: true });
    box()!.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
  });

  it('are still held after another window was in front', () => {
    holdKeys();
    box()!.dispatchEvent(new FocusEvent('blur'));
    expect(box()).not.toBeNull();
  });

  it('are held once when words go twice', () => {
    holdKeys();
    holdKeys();
    expect(document.querySelectorAll(`[${HELD_KEYS_ATTR}]`)).toHaveLength(1);
  });
});
