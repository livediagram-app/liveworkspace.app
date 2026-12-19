import { describe, expect, it } from 'vitest';
import {
  FIND_REPLACE_SHORTCUT_KEYS,
  FIND_SHORTCUT_KEYS,
  isFindKey,
  isFindReplaceChord,
} from './find-replace-shortcut';

// docs/specs/007-editor/find-and-replace.md "Where it sits": Cmd+F on a Mac and Ctrl+F elsewhere, by the letter typed;
// Alt+Shift+F by the key's place, never with Cmd, Ctrl or AltGr.

const key = (over: Partial<KeyboardEvent> & { altGraph?: boolean } = {}) => ({
  key: 'Ï',
  code: 'KeyF',
  altKey: true,
  shiftKey: true,
  metaKey: false,
  ctrlKey: false,
  getModifierState: (k: string) => k === 'AltGraph' && over.altGraph === true,
  ...over,
});

describe('isFindReplaceChord', () => {
  it('is Alt+Shift+F on any layout (by the key, whatever it types)', () => {
    expect(isFindReplaceChord(key())).toBe(true);
    expect(isFindReplaceChord(key({ key: 'F' }))).toBe(true);
  });

  it('is not Cmd/Ctrl+F, Cmd/Ctrl+Shift+F, Alt+F or another letter', () => {
    expect(isFindReplaceChord(key({ altKey: false, metaKey: true }))).toBe(false);
    expect(isFindReplaceChord(key({ altKey: false, ctrlKey: true }))).toBe(false);
    expect(isFindReplaceChord(key({ metaKey: true }))).toBe(false);
    expect(isFindReplaceChord(key({ ctrlKey: true }))).toBe(false);
    expect(isFindReplaceChord(key({ shiftKey: false }))).toBe(false);
    expect(isFindReplaceChord(key({ code: 'KeyH' }))).toBe(false);
  });

  it('is never AltGr', () => {
    expect(isFindReplaceChord(key({ altGraph: true }))).toBe(false);
  });

  it('is listed as ⌥⇧F', () => {
    expect(FIND_REPLACE_SHORTCUT_KEYS).toEqual(['⌥', '⇧', 'F']);
  });
});

describe('isFindKey', () => {
  const f = (over: Partial<KeyboardEvent> = {}) => ({
    key: 'f',
    code: 'KeyF',
    altKey: false,
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
    ...over,
  });

  it('is Cmd+F on a Mac, never Ctrl+F there (the caret forward a letter)', () => {
    expect(isFindKey(f({ metaKey: true }), true)).toBe(true);
    expect(isFindKey(f({ ctrlKey: true }), true)).toBe(false);
    expect(isFindKey(f({ metaKey: true, ctrlKey: true }), true)).toBe(false);
  });

  it('is Ctrl+F elsewhere, never the system key with F', () => {
    expect(isFindKey(f({ ctrlKey: true }), false)).toBe(true);
    expect(isFindKey(f({ metaKey: true }), false)).toBe(false);
    expect(isFindKey(f({ ctrlKey: true, metaKey: true }), false)).toBe(false);
  });

  it('is never with Shift or Alt, nor F alone', () => {
    expect(isFindKey(f({ metaKey: true, shiftKey: true }), true)).toBe(false);
    expect(isFindKey(f({ ctrlKey: true, altKey: true }), false)).toBe(false);
    expect(isFindKey(f(), true)).toBe(false);
    expect(isFindKey(f(), false)).toBe(false);
  });

  it('is the letter f wherever the layout puts it, or the F place where it types no Latin letter', () => {
    expect(isFindKey(f({ ctrlKey: true, key: 'F' }), false)).toBe(true);
    expect(isFindKey(f({ ctrlKey: true, key: 'f', code: 'KeyY' }), false)).toBe(true);
    expect(isFindKey(f({ ctrlKey: true, key: 'а' }), false)).toBe(true);
    expect(isFindKey(f({ ctrlKey: true, key: 'u' }), false)).toBe(false);
    expect(isFindKey(f({ ctrlKey: true, key: 'g', code: 'KeyG' }), false)).toBe(false);
  });

  it('is listed as ⌘F', () => {
    expect(FIND_SHORTCUT_KEYS).toEqual(['⌘', 'F']);
  });
});
