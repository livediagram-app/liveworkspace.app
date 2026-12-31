// @vitest-environment jsdom

import { describeElementStyle } from '@liveworkspace/editor-suites/element-style-suite';
import { renderHook } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import {
  createArrow,
  createImage,
  createShape,
  createTable,
  type Element,
  type ImageElement,
  type Tab,
} from '@liveplanner/project';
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
    }),
  ).result.current;
  return { style, result: () => committed.elements, tab: () => committed };
}

describeElementStyle({ createArrow, createShape, createTable, harness });

describe('useElementStyle Caption Card (docs/specs/009-elements/web-components-and-no-groups.md)', () => {
  it('adds and removes a caption card on any image', () => {
    const img = createImage(0, 0);
    const { style, result } = harness([img], new Set([img.id]));
    style.setHeroCaptionSelected(true);
    expect((result()[0] as ImageElement).heroCaption?.title).toBe('Hero title');
    style.setHeroCaptionSelected(true);
    expect((result()[0] as ImageElement).heroCaption?.title).toBe('Hero title');
    style.setHeroCaptionSelected(false);
    expect('heroCaption' in (result()[0] as ImageElement)).toBe(false);
  });
});
