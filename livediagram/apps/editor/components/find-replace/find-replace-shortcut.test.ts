import { describe, expect, it } from 'vitest';
import {
  FIND_REPLACE_SHORTCUT_KEYS,
  FIND_SHORTCUT_KEYS,
  isFindReplaceChord,
} from './find-replace-shortcut';

// docs/specs/007-editor/find-and-replace.md "Where it sits": Alt+Shift+F by the key's place, never with Cmd, Ctrl or AltGr.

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

describe('FIND_SHORTCUT_KEYS', () => {
  // The matcher is the shared isFindKey (packages/workbench/src/hooks/editor/find-shortcut.test.ts).
  it('is listed as ⌘F', () => {
    expect(FIND_SHORTCUT_KEYS).toEqual(['⌘', 'F']);
  });
});
