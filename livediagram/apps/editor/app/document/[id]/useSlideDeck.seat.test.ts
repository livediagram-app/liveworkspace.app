// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseStoredPresentation, storePresentation, type Tab } from '@livediagram/document';
import { useSlideDeck } from './useSlideDeck';

// docs/specs/012-collaboration/presentation-mode.md "Decks a template seeds": a presented template's slides go on
// after the deck's own, and are saved like any deck edit; "A template replaces the slides its empty tab still names"
// (Work Tracker 1962): the slides the tab it landed on still named go first.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/hooks/ui/useSlideThumbnails', () => ({ useSlideThumbnails: () => new Map() }));
vi.mock('@/lib/editor-deferred-code', () => ({ loadPresentationOverlay: () => Promise.resolve() }));

const tabs = [
  { id: 'a', name: 'a', elements: [] },
  { id: 'b', name: 'b', elements: [] },
] as unknown as Tab[];
const slide = (id: string, tabId = 'a') => ({ id, tabId, elementIds: ['x'] });

function deck(isReadOnly: boolean, held = [slide('mine', 'b')]) {
  const saveDeck = vi.fn<(serialised: string | null) => void>();
  const hook = renderHook(() =>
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
  );
  act(() => hook.result.current.hydrateDeck(JSON.stringify(storePresentation({ slides: held }))));
  return { ...hook, saveDeck };
}

describe('useSlideDeck seatTemplateSlides', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("puts the slides after the deck's own and saves them", () => {
    const { result, saveDeck } = deck(false);
    act(() => result.current.seatTemplateSlides('a', [slide('t1'), slide('t2')]));
    expect(result.current.deck.slides.map((s) => s.id)).toEqual(['mine', 't1', 't2']);
    act(() => {
      vi.runAllTimers();
    });
    const saved = parseStoredPresentation(saveDeck.mock.calls.at(-1)![0]);
    expect(saved?.decks[0]?.slides.map((s) => s.id)).toEqual(['mine', 't1', 't2']);
  });

  it("drops the slides an undone template left on the tab, keeping every other tab's", () => {
    // Pick the Gantt chart, undo it, pick the Flowchart: the Gantt's four slides framed nothing (Work Tracker 1962).
    const { result, saveDeck } = deck(false, [
      slide('gantt-1'),
      slide('mine', 'b'),
      slide('gantt-2'),
    ]);
    act(() => result.current.seatTemplateSlides('a', [slide('t1')]));
    expect(result.current.deck.slides.map((s) => s.id)).toEqual(['mine', 't1']);
    act(() => {
      vi.runAllTimers();
    });
    expect(
      parseStoredPresentation(saveDeck.mock.calls.at(-1)![0])?.decks[0]?.slides.map((s) => s.id),
    ).toEqual(['mine', 't1']);
  });

  it('clears the stale slides for a template that seeds none', () => {
    const { result } = deck(false, [slide('gantt-1'), slide('mine', 'b')]);
    act(() => result.current.seatTemplateSlides('a', []));
    expect(result.current.deck.slides.map((s) => s.id)).toEqual(['mine']);
  });

  it('changes nothing for a viewer, or with nothing to drop or add', () => {
    const viewer = deck(true, [slide('gantt-1')]);
    act(() => viewer.result.current.seatTemplateSlides('a', [slide('t1')]));
    expect(viewer.result.current.deck.slides.map((s) => s.id)).toEqual(['gantt-1']);
    const editor = deck(false);
    act(() => editor.result.current.seatTemplateSlides('a', []));
    act(() => {
      vi.runAllTimers();
    });
    expect(editor.saveDeck).not.toHaveBeenCalled();
  });
});
