// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { findChordOf, isCommandLetter, isFindKey, seedFromSelection } from './find-shortcut';

// docs/specs/007-editor/find-and-replace.md "Opening and closing": the chords open Find only while the document has
// the keyboard; elsewhere the browser keeps its own find.
type Key = Parameters<typeof findChordOf>[0];
const key = (over: Partial<Key>): Key => ({
  key: 'f',
  code: 'KeyF',
  metaKey: true,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  target: document.body,
  ...over,
});
const open = { standsAside: false, apple: true };
const pc = { standsAside: false, apple: false };

afterEach(() => {
  document.body.innerHTML = '';
  window.getSelection()?.removeAllRanges();
});

describe('findChordOf', () => {
  it('reads Cmd+F as Find and Cmd+Shift+H as Replace on a Mac', () => {
    expect(findChordOf(key({}), open)).toBe('find');
    expect(findChordOf(key({ key: 'H', code: 'KeyH', shiftKey: true }), open)).toBe('replace');
  });

  it('reads Ctrl+F and Ctrl+Shift+H elsewhere', () => {
    const ctrl = { metaKey: false, ctrlKey: true };
    expect(findChordOf(key(ctrl), pc)).toBe('find');
    expect(findChordOf(key({ ...ctrl, key: 'H', code: 'KeyH', shiftKey: true }), pc)).toBe(
      'replace',
    );
  });

  // Work Tracker 1972: Ctrl+F on a Mac moves the caret forward a letter in the writing; the system key elsewhere.
  it('leaves Ctrl+F to a Mac and Cmd+F (the Windows key) to every other system', () => {
    expect(findChordOf(key({ metaKey: false, ctrlKey: true }), open)).toBeNull();
    expect(findChordOf(key({ metaKey: true, ctrlKey: true }), open)).toBeNull();
    expect(findChordOf(key({}), pc)).toBeNull();
    expect(
      findChordOf(key({ metaKey: false, ctrlKey: true, key: 'H', shiftKey: true }), open),
    ).toBeNull();
  });

  it('goes by the letter typed: Dvorak Cmd+U is left alone, its Cmd+F is Find', () => {
    // Dvorak types u on the QWERTY F key and f on the QWERTY Y key.
    expect(findChordOf(key({ key: 'u', code: 'KeyF' }), open)).toBeNull();
    expect(findChordOf(key({ key: 'f', code: 'KeyY' }), open)).toBe('find');
    expect(findChordOf(key({ key: 'H', code: 'KeyJ', shiftKey: true }), open)).toBe('replace');
    expect(findChordOf(key({ key: 'D', code: 'KeyH', shiftKey: true }), open)).toBeNull();
  });

  it('goes by the key where the layout types no Latin letter', () => {
    expect(findChordOf(key({ key: 'а', code: 'KeyF' }), open)).toBe('find');
    expect(findChordOf(key({ key: 'φ', code: 'KeyF', metaKey: false, ctrlKey: true }), pc)).toBe(
      'find',
    );
    expect(findChordOf(key({ key: 'Р', code: 'KeyH', shiftKey: true }), open)).toBe('replace');
    expect(findChordOf(key({ key: 'а', code: 'KeyG' }), open)).toBeNull();
  });

  it('passes over other keys, no modifier, Alt, and Shift+F', () => {
    expect(findChordOf(key({ metaKey: false }), open)).toBeNull();
    expect(findChordOf(key({ altKey: true }), open)).toBeNull();
    expect(findChordOf(key({ shiftKey: true }), open)).toBeNull();
    expect(findChordOf(key({ key: 'h', code: 'KeyH' }), open)).toBeNull();
    expect(findChordOf(key({ key: 'g', code: 'KeyG' }), open)).toBeNull();
  });

  it("asks the platform when the caller doesn't say", () => {
    // jsdom's navigator.platform is empty: not an Apple device, so Ctrl.
    expect(findChordOf(key({ metaKey: false, ctrlKey: true }), { standsAside: false })).toBe(
      'find',
    );
  });

  it('leaves the key to the browser while a dialog, a deck or an embed stands aside', () => {
    expect(findChordOf(key({}), { standsAside: true })).toBeNull();
  });

  it('leaves the key to the browser in another text field, but not in the writing or the bar', () => {
    document.body.innerHTML = `
      <input id="other" />
      <div class="article-flow"><div id="writing" contenteditable="true">x</div></div>
      <div data-find-bar><input id="bar" /></div>`;
    const at = (id: string) => document.getElementById(id);
    expect(findChordOf(key({ target: at('other') }), open)).toBeNull();
    expect(findChordOf(key({ target: at('writing') }), open)).toBe('find');
    expect(findChordOf(key({ target: at('bar') }), open)).toBe('find');
  });
});

// The one Cmd/Ctrl+F matcher livediagram, livedocuments and liveknowledge share (Work Trackers 1969 and 1972).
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
    expect(isFindKey(f({ metaKey: true, key: 'u' }), true)).toBe(false);
    expect(isFindKey(f({ ctrlKey: true, key: 'g', code: 'KeyG' }), false)).toBe(false);
  });
});

describe('isCommandLetter', () => {
  it('matches any letter by what it types, or by its key on a non-Latin layout', () => {
    const k = { key: 'h', code: 'KeyH', altKey: false, metaKey: true, ctrlKey: false };
    expect(isCommandLetter(k, 'h', true)).toBe(true);
    expect(isCommandLetter(k, 'h', false)).toBe(false);
    expect(isCommandLetter({ ...k, key: 'р' }, 'h', true)).toBe(true);
    expect(isCommandLetter({ ...k, key: 'd' }, 'h', true)).toBe(false);
    expect(isCommandLetter({ ...k, key: 'Dead' }, 'h', true)).toBe(true);
    expect(isCommandLetter({ ...k, altKey: true }, 'h', true)).toBe(false);
  });
});

describe('seedFromSelection', () => {
  const select = (el: Node, from: number, to: number) => {
    const range = document.createRange();
    range.setStart(el, from);
    range.setEnd(el, to);
    const sel = window.getSelection()!;
    sel.removeAllRanges();
    sel.addRange(range);
  };

  it("takes one line of the writing's selection", () => {
    document.body.innerHTML = '<div class="article-flow"><p id="p">Our plan is set</p></div>';
    select(document.getElementById('p')!.firstChild!, 4, 8);
    expect(seedFromSelection(200)).toBe('plan');
    expect(seedFromSelection(3)).toBe('');
  });

  it('takes nothing outside the writing, or with no selection', () => {
    expect(seedFromSelection(200)).toBe('');
    document.body.innerHTML = '<p id="p">Our plan</p>';
    select(document.getElementById('p')!.firstChild!, 0, 3);
    expect(seedFromSelection(200)).toBe('');
  });
});
