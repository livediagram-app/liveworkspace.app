import { describe, expect, it } from 'vitest';
import { runModShortcut, swallowedChord } from './editor-shortcut-keys';

// The Cmd / Ctrl chords are pure of the DOM apart from the event itself, so a plain object stands in for it.

type ModEvent = {
  key: string;
  shiftKey?: boolean;
  code?: string;
  prevented?: boolean;
};

function modLive(isReadOnly = false, participant = false) {
  const calls: string[] = [];
  const live = {
    isReadOnly,
    participant,
    onZoomIn: () => calls.push('zoom-in'),
    onZoomOut: () => calls.push('zoom-out'),
    onZoomReset: () => calls.push('zoom-reset'),
    onOpenSearch: () => calls.push('search'),
    undo: () => calls.push('undo'),
    redo: () => calls.push('redo'),
  };
  return { live, calls };
}

function chord(
  ev: ModEvent,
  isReadOnly = false,
  participant = false,
): { hit: string | null; prevented: boolean } {
  const { live, calls } = modLive(isReadOnly, participant);
  let prevented = false;
  const e = {
    key: ev.key,
    shiftKey: ev.shiftKey ?? false,
    code: ev.code ?? '',
    preventDefault: () => {
      prevented = true;
    },
  } as unknown as KeyboardEvent;
  runModShortcut(e, live as unknown as Parameters<typeof runModShortcut>[1]);
  return { hit: calls[0] ?? null, prevented };
}

describe('runModShortcut (Cmd / Ctrl chords)', () => {
  it('zooms on + / = / - / 0', () => {
    expect(chord({ key: '=' }).hit).toBe('zoom-in');
    expect(chord({ key: '+' }).hit).toBe('zoom-in');
    expect(chord({ key: '-' }).hit).toBe('zoom-out');
    expect(chord({ key: '0' }).hit).toBe('zoom-reset');
  });

  it('opens search on . and K', () => {
    // `.` because browsers reserve Cmd/Ctrl+T; K is the palette convention.
    expect(chord({ key: '.' }).hit).toBe('search');
    expect(chord({ key: 'k' }).hit).toBe('search');
    expect(chord({ key: 'K' }).hit).toBe('search');
  });

  it('separates undo from its three redo spellings', () => {
    expect(chord({ key: 'z' }).hit).toBe('undo');
    expect(chord({ key: 'z', shiftKey: true }).hit).toBe('redo');
    expect(chord({ key: 'y' }).hit).toBe('redo');
  });

  // docs/specs/013-workspace/share-roles.md: a Participant undoes and redoes its own changes; a Viewer does not, and
  // neither gets the Editor's chords.
  it("gives a Participant undo and redo and nothing else of an Editor's", () => {
    expect(chord({ key: 'z' }, true, true).hit).toBe('undo');
    expect(chord({ key: 'z', shiftKey: true }, true, true).hit).toBe('redo');
    expect(chord({ key: 'd' }, true, true).hit).toBeNull();
    expect(chord({ key: 'z' }, true, false).hit).toBeNull();
  });

  it('gives a view-role visitor the zoom and search chords and nothing else', () => {
    expect(chord({ key: '=' }, true).hit).toBe('zoom-in');
    expect(chord({ key: 'k' }, true).hit).toBe('search');
    expect(chord({ key: 'z' }, true).hit).toBeNull();
    expect(chord({ key: 'x' }, true).hit).toBeNull();
    expect(chord({ key: 'a' }, true).hit).toBeNull();
  });

  it('preventDefaults what it handles, and leaves the rest alone', () => {
    expect(chord({ key: 'z' }).prevented).toBe(true);
    expect(chord({ key: 'j' }).prevented).toBe(false);
  });
});

describe('swallowedChord', () => {
  const press = (key: string, code = '', shiftKey = true) => ({ key, code, shiftKey });

  it("takes the browser's own Cmd+A and Cmd+D, and Cmd+Shift+L", () => {
    expect(swallowedChord(press('a', '', false))).toBe(true);
    expect(swallowedChord(press('d', '', false))).toBe(true);
    expect(swallowedChord(press('l'))).toBe(true);
    // Plain Cmd+L is the address bar, and Cmd+C copies text off the page.
    expect(swallowedChord(press('l', '', false))).toBe(false);
    expect(swallowedChord(press('c', '', false))).toBe(false);
  });

  it('takes the shifted brackets by key or code', () => {
    expect(swallowedChord(press('}'))).toBe(true);
    expect(swallowedChord(press('', 'BracketLeft'))).toBe(true);
    expect(swallowedChord(press(']', 'BracketRight', false))).toBe(false);
  });

  it('leaves an empty key alone rather than reading it as a bracket', () => {
    expect(swallowedChord(press(''))).toBe(false);
  });
});
