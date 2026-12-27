import { describe, expect, it } from 'vitest';
import { isConnectArrowKey } from './connect-arrow-key';

const key = (
  k: string,
  mods: Partial<Record<'shiftKey' | 'altKey' | 'metaKey' | 'ctrlKey', boolean>> = {},
) => ({
  key: k,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ctrlKey: false,
  ...mods,
});

// docs/specs/008-canvas/canvas-and-palette.md "Type-to-edit" (Work Tracker 1993).
describe('isConnectArrowKey', () => {
  it('is Shift+A', () => {
    expect(isConnectArrowKey(key('A', { shiftKey: true }))).toBe(true);
  });

  it('counts Shift+A under Caps Lock, which reports a lower-case a', () => {
    expect(isConnectArrowKey(key('a', { shiftKey: true }))).toBe(true);
  });

  it('is never plain A, which types into a selected label', () => {
    expect(isConnectArrowKey(key('a'))).toBe(false);
    // Caps Lock alone: a capital with no Shift is typing.
    expect(isConnectArrowKey(key('A'))).toBe(false);
  });

  it('is no other Shift letter', () => {
    expect(isConnectArrowKey(key('D', { shiftKey: true }))).toBe(false);
    expect(isConnectArrowKey(key('Q', { shiftKey: true }))).toBe(false);
  });

  it('stands down for Alt, Cmd and Ctrl', () => {
    expect(isConnectArrowKey(key('A', { shiftKey: true, altKey: true }))).toBe(false);
    expect(isConnectArrowKey(key('A', { shiftKey: true, metaKey: true }))).toBe(false);
    expect(isConnectArrowKey(key('A', { shiftKey: true, ctrlKey: true }))).toBe(false);
  });
});
