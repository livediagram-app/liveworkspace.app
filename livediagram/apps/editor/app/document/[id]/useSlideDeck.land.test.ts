// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseStoredPresentation, storePresentation, type Tab } from '@livediagram/document';
import { useSlideDeck } from './useSlideDeck';

// docs/specs/012-collaboration/presentation-mode.md "A template's slides follow its land" (Work Tracker 1962): pick a
// presented template, Undo, and Present offers none of its slides; Redo brings them back where they were.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/hooks/ui/useSlideThumbnails', () => ({ useSlideThumbnails: () => new Map() }));
vi.mock('@/lib/editor-deferred-code', () => ({ loadPresentationOverlay: () => Promise.resolve() }));

const box = (id: string) => ({ id, type: 'shape', x: 0, y: 0, width: 10, height: 10 }) as never;
const tabsWith = (...ids: string[]): Tab[] =>
  [
    { id: 'a', name: 'a', elements: ids.map(box) },
    { id: 'b', name: 'b', elements: [box('other')] },
  ] as Tab[];
const mine = { id: 'mine', tabId: 'b', elementIds: ['other'] };
const seeded = [
  { id: 'g1', tabId: 'a', elementIds: ['x', 'y'] },
  { id: 'g2', tabId: 'a', elementIds: ['y'] },
];

function render(isReadOnly = false) {
  const saveDeck = vi.fn<(serialised: string | null) => void>();
  const hook = renderHook(
    ({ tabs }: { tabs: Tab[] }) =>
      useSlideDeck({
        prefs: {},
        commitPrefs: () => {},
        tabs,
        activeTabId: 'a',
        setActiveId: vi.fn(),
        readSelection: () => ({ ids: new Set() }) as never,
        setSelectedId: vi.fn(),
        setMultiSelectedIds: vi.fn(),
        isReadOnly,
        saveDeck,
      }),
    { initialProps: { tabs: tabsWith() } },
  );
  act(() => hook.result.current.hydrateDeck(JSON.stringify(storePresentation({ slides: [mine] }))));
  return { ...hook, saveDeck };
}

const ids = (r: { current: { deck: { slides: { id: string }[] } } }) =>
  r.current.deck.slides.map((s) => s.id);

describe('useSlideDeck: a template land and its undo', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('takes the seeded slides out on Undo and puts them back on Redo, saving each', () => {
    const { result, rerender, saveDeck } = render();
    // The land: the tab gains the template's elements in the same turn the slides are seated.
    act(() => {
      result.current.seatTemplateSlides('a', seeded, ['x', 'y']);
      rerender({ tabs: tabsWith('x', 'y') });
    });
    expect(ids(result)).toEqual(['mine', 'g1', 'g2']);
    expect(result.current.runnable).toHaveLength(3);
    // Undo: the tab is empty again.
    act(() => rerender({ tabs: tabsWith() }));
    expect(ids(result)).toEqual(['mine']);
    expect(result.current.runnable.map((r) => r.slide.id)).toEqual(['mine']);
    act(() => {
      vi.runAllTimers();
    });
    expect(
      parseStoredPresentation(saveDeck.mock.calls.at(-1)![0])?.decks[0]?.slides.map((s) => s.id),
    ).toEqual(['mine']);
    // Redo.
    act(() => rerender({ tabs: tabsWith('x', 'y') }));
    expect(ids(result)).toEqual(['mine', 'g1', 'g2']);
  });

  it('forgets the land when a template nobody presents lands on the tab next', () => {
    const { result, rerender } = render();
    act(() => {
      result.current.seatTemplateSlides('a', seeded, ['x', 'y']);
      rerender({ tabs: tabsWith('x', 'y') });
    });
    act(() => rerender({ tabs: tabsWith() }));
    act(() => {
      result.current.seatTemplateSlides('a', [], ['z']);
      rerender({ tabs: tabsWith('z') });
    });
    // The undone template's elements never come back to bring its slides with them.
    act(() => rerender({ tabs: tabsWith('x', 'y') }));
    expect(ids(result)).toEqual(['mine']);
  });

  it('follows nothing for a viewer', () => {
    const { result, rerender } = render(true);
    act(() => {
      result.current.seatTemplateSlides('a', seeded, ['x', 'y']);
      rerender({ tabs: tabsWith('x', 'y') });
    });
    act(() => rerender({ tabs: tabsWith() }));
    expect(ids(result)).toEqual(['mine']);
  });
});
