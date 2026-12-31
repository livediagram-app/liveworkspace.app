// @vitest-environment jsdom

import { describeElementStyle } from '@liveworkspace/editor-suites/element-style-suite';
import { renderHook } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import {
  createArrow,
  createShape,
  createTable,
  type Element,
  type Tab,
} from '@livediagram/document';
import { useElementStyle } from './useElementStyle';

// useElementStyle builds plain handler closures from its deps (no internal
// React hooks), so one render gives the handlers the tests drive. These tests pin the
// selection-wide setters to a MULTI-selection (selectedId null, two shapes in
// currentSelectionIds), guarding against the "applies to the single selection
// only" regression where a setter reads selectedId instead of the selection
// set.

function harness(elements: Element[], selection: Set<string>) {
  const tab: Tab = { id: 'tab1', name: 'Tab', elements };
  let committed = tab;
  const style = renderHook(() =>
    useElementStyle({
      currentSelectionIds: () => new Set(selection),
      selectionPrimary: () => elements.find((e) => selection.has(e.id)) ?? null,
      // multi-select: no single id
      readSelection: () => ({ selectedId: null, multiSelectedIds: new Set<string>() }),
      activeTab: committed,
      activeId: 'tab1',
      editsBlocked: false,
      commit: (map) => {
        committed = { ...committed, elements: map(committed.elements) };
      },
      commitActiveTab: (map) => {
        committed = map(committed);
      },
      tickTabs: (map) => {
        committed = map([committed])[0]!;
      },
      checkpointBurst: () => {},
      notify: () => {},
    }),
  ).result.current;
  return { style, result: () => committed.elements, tab: () => committed };
}

describeElementStyle({ createArrow, createShape, createTable, harness });

describe('useElementStyle rating (docs/specs/009-elements/rating.md)', () => {
  it('sets the star score (clamped 0..5) on the rating shape', () => {
    const a = createShape('rating', 0, 0);
    const { style, result } = harness([a], new Set([a.id]));
    style.setRatingSelected(4);
    expect((result()[0] as { rating?: number }).rating).toBe(4);
    style.setRatingSelected(99);
    expect((result()[0] as { rating?: number }).rating).toBe(5);
  });

  it('sets and clears the rating animation', () => {
    const a = createShape('rating', 0, 0);
    const { style, result } = harness([a], new Set([a.id]));
    style.setRatingAnimSelected('twinkle');
    expect((result()[0] as { ratingAnim?: string }).ratingAnim).toBe('twinkle');
    style.setRatingAnimSelected(null);
    expect((result()[0] as { ratingAnim?: string }).ratingAnim).toBeUndefined();
  });

  it('leaves non-rating shapes untouched', () => {
    const a = createShape('square', 0, 0);
    const { style, result } = harness([a], new Set([a.id]));
    style.setRatingSelected(4);
    expect((result()[0] as { rating?: number }).rating).toBeUndefined();
  });
});
