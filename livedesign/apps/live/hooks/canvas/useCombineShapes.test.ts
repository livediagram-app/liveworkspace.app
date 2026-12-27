// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { layOutPages, type Element, type Tab } from '@livedesign/design';
import { combinableSelection, useCombineShapes } from './useCombineShapes';

// docs/specs/007-editor/logo-pages.md "Combine": offered for two or more combinable, unlocked
// elements whose centres are all on one logo page.
describe('combinableSelection', () => {
  const pages = layOutPages([
    { id: 'l', orientation: 'portrait', size: 'logo', kind: 'logo' },
    { id: 'i', orientation: 'portrait' },
  ]);
  const sq = (id: string, x: number, extra: object = {}): Element => ({
    id,
    type: 'shape',
    shape: 'square',
    x,
    y: 0,
    width: 50,
    height: 50,
    ...extra,
  });
  const els = [sq('a', 0), sq('b', 20), sq('c', 2000), sq('d', 30, { locked: true })];

  it('gives the selection in stacking order on one logo page', () => {
    expect(combinableSelection(els, new Set(['b', 'a']), pages)?.map((e) => e.id)).toEqual([
      'a',
      'b',
    ]);
  });

  it('is null outside Pages, for one element, across pages, or with a locked one', () => {
    expect(combinableSelection(els, new Set(['a', 'b']), null)).toBeNull();
    expect(combinableSelection(els, new Set(['a']), pages)).toBeNull();
    expect(combinableSelection(els, new Set(['a', 'c']), pages)).toBeNull();
    expect(combinableSelection(els, new Set(['a', 'd']), pages)).toBeNull();
  });

  it('takes the arrows on the inputs, and leaves a locked one ending where it was drawn', async () => {
    const arrow = (id: string, extra: object = {}): Element => ({
      id,
      type: 'arrow',
      from: { kind: 'pinned', elementId: 'b', anchor: 'e' },
      to: { kind: 'free', x: 200, y: 25 },
      ...extra,
    });
    const elements = [sq('a', 0), sq('b', 20), arrow('go'), arrow('stay', { locked: true })];
    let now: Element[] = elements;
    const { result } = renderHook(() =>
      useCombineShapes({
        activeTab: { id: 't', name: 'T', elements } as Tab,
        pages,
        currentSelectionIds: () => new Set(['a', 'b']),
        commit: (map) => {
          now = map(now);
        },
        setSelectedId: vi.fn(),
        setMultiSelectedIds: vi.fn(),
        toast: { info: vi.fn(), error: vi.fn() } as never,
        readOnly: false,
      }),
    );
    await result.current.combineSelected('unite');
    expect(now.map((el) => el.type)).toEqual(['path', 'arrow']);
    expect(now[1]).toMatchObject({ id: 'stay', from: { kind: 'free', x: 70, y: 25 } });
  });
});
