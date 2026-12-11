import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@livediagram/document';
import { findingsText, gateFindings, lintOf, overlapPairs } from './gate';

// The gate (blueprint ai-drawing.md "The gate"): what a draft brings in on what it touched fails it; what the tab
// already had does not.

const box = (id: string, x: number, y = 0): Element => ({
  id,
  type: 'shape',
  shape: 'square',
  x,
  y,
  width: 120,
  height: 60,
  label: id,
});
const link = (id: string, from: string, to: string, a = 'e', b = 'w'): Element =>
  ({
    id,
    type: 'arrow',
    from: { kind: 'pinned', elementId: from, anchor: a },
    to: { kind: 'pinned', elementId: to, anchor: b },
  }) as Element;
const tab = (elements: Element[]): Tab => ({ id: 't', name: 'T', elements });
const run = (before: Element[] | null, after: Element[], touched: string[]) =>
  gateFindings(
    before ? { tab: tab(before), lint: lintOf(tab(before)) } : null,
    { tab: tab(after), lint: lintOf(tab(after)) },
    new Set(touched),
  );

describe('gateFindings', () => {
  it('passes a clean result', () => {
    expect(run(null, [box('a', 0), box('b', 300), link('ab', 'a', 'b')], ['a', 'b', 'ab'])).toEqual(
      [],
    );
  });

  it('fails an overlap the draft brought in on an element it added', () => {
    const before = [box('a', 0)];
    const found = run(before, [...before, box('c', 30, 10)], ['c']);
    expect(found.map((f) => f.code)).toContain('box-overlap');
  });

  it('passes an overlap the tab already had, and one on elements the draft did not touch', () => {
    const before = [box('a', 0), box('b', 30, 10)];
    expect(run(before, [...before, box('c', 600)], ['c'])).toEqual([]);
  });

  it('fails crossings a tab without any gained, and lets a tab that had them keep them', () => {
    const square = [box('a', 0, 0), box('b', 400, 0), box('c', 0, 300), box('d', 400, 300)];
    const crossed = [...square, link('ad', 'a', 'd', 'se', 'nw'), link('bc', 'b', 'c', 'sw', 'ne')];
    const brought = run(square, crossed, ['ad', 'bc']);
    expect(brought.map((f) => f.code)).toContain('edge-crossings');
    expect(run(crossed, [...crossed, box('e', 900)], ['e']).map((f) => f.code)).not.toContain(
      'edge-crossings',
    );
  });

  it('phrases every fix as operations the vocabulary has, never a "route" (Work Tracker 1682)', () => {
    const before = [box('a', 0), box('mid', 300), box('b', 600)];
    const square = [box('p', 0, 300), box('q', 400, 300), box('r', 0, 600), box('s', 400, 600)];
    const found = [
      ...run(before, [...before, link('ab', 'a', 'b')], ['ab']),
      ...run(
        square,
        [...square, link('ps', 'p', 's', 'se', 'nw'), link('qr', 'q', 'r', 'sw', 'ne')],
        ['ps', 'qr'],
      ),
    ];
    expect(found.map((f) => f.code)).toEqual(
      expect.arrayContaining(['arrow-behind-box', 'edge-crossings']),
    );
    for (const f of found) expect(f.fix).not.toMatch(/\broute\b/);
    expect(found.find((f) => f.message.includes('passes through'))!.fix).toContain('line=angled');
  });
});

describe('overlapPairs', () => {
  const at = (id: string, x: number, y: number, w = 120, h = 60, shape = 'square') =>
    ({ id, type: 'shape', shape, x, y, width: w, height: h, label: id }) as Element;
  it('names partial overlaps on touched boxes only, once a pair', () => {
    const elements = [at('a', 0, 0), at('b', 50, 20), at('c', 500, 0), at('d', 530, 10)];
    expect(overlapPairs({ elements }, new Set(['a', 'b']))).toEqual(['a,b']);
  });
  it('leaves out a box wholly inside another, a frame or lane, and a graze within the tolerance', () => {
    const elements = [
      at('card', 0, 0, 300, 200),
      at('badge', 10, 10, 30, 20),
      at('f', -50, -50, 1000, 1000, 'frame'),
      at('edge', 297, 0),
    ];
    expect(overlapPairs({ elements }, new Set(['badge', 'f', 'edge']))).toEqual([]);
  });
  it('lets a draft keep an overlap the tab already had on an element it changed', () => {
    const before = [at('a', 0, 0), at('b', 50, 20)];
    const after = [{ ...before[0]!, label: 'renamed' } as Element, before[1]!];
    expect(run(before, after, ['a'])).toEqual([]);
  });
});

describe('findingsText', () => {
  it('says each finding with its fix', () => {
    const text = findingsText([
      {
        code: 'box-overlap',
        severity: 'error',
        refs: ['a', 'c'],
        message: 'a and c overlap',
        fix: 'move c',
      },
    ]);
    expect(text).toContain('failed the layout check');
    expect(text).toContain('- box-overlap: a and c overlap (fix: move c)');
  });
});
