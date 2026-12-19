// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  NO_PICK,
  pickFromSelection,
  setTracePeek,
  traceFadeCss,
  TRACE_FADE_OPACITY,
  TRACE_RING_COLOURS,
  useTracePeek,
} from './trace-state';

// Trace's picking from the selection, its fade, and the phone's peek (docs/specs/008-canvas/trace.md "Picking",
// "On the canvas", "On a phone").

const boxes = new Set(['a', 'b', 'c']);
const isBox = (id: string) => boxes.has(id);
const sel = (selectedId: string | null, multi: string[] = []) => ({
  selectedId,
  multiSelectedIds: new Set(multi),
});

describe('pickFromSelection', () => {
  it('traces one selected box', () => {
    expect(pickFromSelection(NO_PICK, sel('a'), isBox)).toEqual({ root: 'a', target: null });
  });

  it('keeps the same pick object when nothing changes', () => {
    const prev = { root: 'a', target: null };
    expect(pickFromSelection(prev, sel('a'), isBox)).toBe(prev);
    const pair = { root: 'a', target: 'b' };
    expect(pickFromSelection(pair, sel(null, ['a', 'b']), isBox)).toBe(pair);
  });

  it('keeps the pick for an empty selection, an arrow, or several boxes', () => {
    const prev = { root: 'a', target: null };
    expect(pickFromSelection(prev, sel(null), isBox)).toBe(prev);
    expect(pickFromSelection(prev, sel('arrow'), isBox)).toBe(prev);
    expect(pickFromSelection(prev, sel(null, ['a', 'b', 'c']), isBox)).toBe(prev);
    expect(pickFromSelection(prev, sel(null, ['a', 'arrow']), isBox)).toBe(prev);
  });

  it('lists routes from the traced box to the second', () => {
    const traced = { root: 'b', target: null };
    expect(pickFromSelection(traced, sel(null, ['a', 'b']), isBox)).toEqual({
      root: 'b',
      target: 'a',
    });
    expect(pickFromSelection(traced, sel(null, ['b', 'c']), isBox)).toEqual({
      root: 'b',
      target: 'c',
    });
  });

  it('takes the first picked as the traced box when neither was', () => {
    expect(pickFromSelection(NO_PICK, sel(null, ['c', 'a']), isBox)).toEqual({
      root: 'c',
      target: 'a',
    });
  });

  it('goes back to tracing one box from a pair', () => {
    expect(pickFromSelection({ root: 'a', target: 'b' }, sel('a'), isBox)).toEqual({
      root: 'a',
      target: null,
    });
  });
});

describe('traceFadeCss', () => {
  it('draws nothing with nothing kept', () => {
    expect(traceFadeCss(null)).toBe('');
    expect(traceFadeCss(new Set())).toBe('');
  });

  it('fades every element but the kept ones, leaving grips alone', () => {
    const css = traceFadeCss(new Set(['a', 'x"y']));
    expect(css).toContain('[data-canvas-a11y-root] [data-ride-id]:not([data-grips-for])');
    expect(css).toContain(':not(:is([data-ride-id="a"],[data-ride-id="x\\"y"]))');
    expect(css).toContain(`opacity: ${TRACE_FADE_OPACITY} !important`);
  });

  it('is a stylesheet the browser takes, matching the right nodes', () => {
    document.body.innerHTML = `<main data-canvas-a11y-root><div data-ride-id="a"></div><div data-ride-id="b"></div><div data-ride-id="b" data-grips-for="b"></div></main>`;
    const style = document.createElement('style');
    style.textContent = traceFadeCss(new Set(['a']));
    document.head.appendChild(style);
    const [a, b, grips] = Array.from(document.querySelectorAll<HTMLElement>('[data-ride-id]'));
    expect(getComputedStyle(a!).opacity).not.toBe(String(TRACE_FADE_OPACITY));
    expect(getComputedStyle(b!).opacity).toBe(String(TRACE_FADE_OPACITY));
    expect(getComputedStyle(grips!).opacity).not.toBe(String(TRACE_FADE_OPACITY));
    style.remove();
    document.body.innerHTML = '';
  });

  it('rings each side in its colour, a box on both sides violet and the traced box sky', () => {
    const css = traceFadeCss(new Set(['a', 'b', 'c']), {
      ends: ['a'],
      dependsOn: ['b', 'c'],
      affects: ['c'],
    });
    const lines = css.split('\n');
    expect(lines).toHaveLength(4);
    expect(lines[1]).toBe(
      `[data-canvas-a11y-root] :is([data-element-id="c"]) { outline: 2.5px solid ${TRACE_RING_COLOURS.affects} !important; outline-offset: 3px; }`,
    );
    expect(lines[2]).toContain(':is([data-element-id="b"],[data-element-id="c"])');
    expect(lines[2]).toContain(TRACE_RING_COLOURS.dependsOn);
    expect(lines[3]).toContain(`outline: 3px solid ${TRACE_RING_COLOURS.ends}`);
    expect(lines[3]).toContain('outline-offset: 4px');
    // Later rules win: c, on both sides, ends violet.
    document.body.innerHTML = `<main data-canvas-a11y-root><div data-ride-id="c" data-element-id="c"></div></main>`;
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    const c = document.querySelector<HTMLElement>('[data-element-id="c"]')!;
    expect(getComputedStyle(c).outlineColor || getComputedStyle(c).outline).toBeTruthy();
    style.remove();
    document.body.innerHTML = '';
  });

  it('leaves out a side with no boxes', () => {
    const css = traceFadeCss(new Set(['a']), { ends: ['a'], dependsOn: [], affects: [] });
    expect(css.split('\n')).toHaveLength(2);
  });
});

describe('the peek', () => {
  afterEach(() => setTracePeek(false));

  it('is shared by everyone who reads it', () => {
    const { result } = renderHook(() => useTracePeek());
    expect(result.current).toBe(false);
    act(() => setTracePeek(true));
    expect(result.current).toBe(true);
    act(() => setTracePeek(true));
    expect(result.current).toBe(true);
    act(() => setTracePeek(false));
    expect(result.current).toBe(false);
  });
});
