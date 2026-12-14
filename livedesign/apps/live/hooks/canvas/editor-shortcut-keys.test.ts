import { describe, expect, it } from 'vitest';
import { alignActionForKey, coveredKeyRole } from './editor-shortcut-keys';

describe('coveredKeyRole', () => {
  const chord = (key: string, code = '') => ({
    key,
    code,
    metaKey: true,
    ctrlKey: false,
    shiftKey: true,
    altKey: false,
  });

  it('swallows the z-order chords by key or code', () => {
    expect(coveredKeyRole(chord('}'))).toBe('swallow');
    expect(coveredKeyRole(chord('', 'BracketLeft'))).toBe('swallow');
  });

  it('leaves an empty key alone rather than reading it as a bracket', () => {
    expect(coveredKeyRole(chord(''))).toBe('ignore');
  });
});

// docs/specs/008-canvas/align-and-distribute.md "Keys".
describe('alignActionForKey', () => {
  const key = (code: string, more: Partial<KeyboardEvent> = {}) => ({
    code,
    altKey: true,
    shiftKey: false,
    metaKey: false,
    ctrlKey: false,
    ...more,
  });

  it('reads Alt with A, H, D, W, V, S as the six aligns', () => {
    expect(alignActionForKey(key('KeyA'))).toEqual({ kind: 'align', edge: 'left' });
    expect(alignActionForKey(key('KeyH'))).toEqual({ kind: 'align', edge: 'centre' });
    expect(alignActionForKey(key('KeyD'))).toEqual({ kind: 'align', edge: 'right' });
    expect(alignActionForKey(key('KeyW'))).toEqual({ kind: 'align', edge: 'top' });
    expect(alignActionForKey(key('KeyV'))).toEqual({ kind: 'align', edge: 'middle' });
    expect(alignActionForKey(key('KeyS'))).toEqual({ kind: 'align', edge: 'bottom' });
  });

  it('reads Alt+Shift with H and V as Distribute', () => {
    expect(alignActionForKey(key('KeyH', { shiftKey: true }))).toEqual({
      kind: 'distribute',
      axis: 'horizontal',
    });
    expect(alignActionForKey(key('KeyV', { shiftKey: true }))).toEqual({
      kind: 'distribute',
      axis: 'vertical',
    });
    expect(alignActionForKey(key('KeyA', { shiftKey: true }))).toBeNull();
  });

  it('leaves plain keys, Cmd, Ctrl and AltGr alone', () => {
    expect(alignActionForKey(key('KeyA', { altKey: false }))).toBeNull();
    expect(alignActionForKey(key('KeyA', { metaKey: true }))).toBeNull();
    expect(alignActionForKey(key('KeyA', { ctrlKey: true }))).toBeNull();
    expect(
      alignActionForKey({ ...key('KeyA'), getModifierState: (k: string) => k === 'AltGraph' }),
    ).toBeNull();
    expect(alignActionForKey(key('KeyQ'))).toBeNull();
  });
});
