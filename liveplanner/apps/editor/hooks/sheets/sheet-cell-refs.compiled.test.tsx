// @vitest-environment jsdom
// Naming a drawn Sheet and its cells (docs/specs/029-sheets/sheet.md "Cell comments") as the editor's build runs it,
// through the React Compiler: a Sheet drawn, renamed or laid out anew after the thread shows is named anew.
import { act, renderHook } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

const { registerCellNamer, useCellRef, useSheetTitle } = await vi.importActual<
  typeof import('./sheet-cell-refs')
>('./sheet-cell-refs?compiled');

it('names a Sheet and its cell once it is drawn, and again as either changes', () => {
  const title = renderHook(() => useSheetTitle('s1'));
  const cell = renderHook(() => useCellRef('s1', 'r1:c1'));
  expect([title.result.current, cell.result.current]).toEqual([undefined, undefined]);
  act(() => void registerCellNamer('s1', () => 'A1', 'Budget'));
  expect([title.result.current, cell.result.current]).toEqual(['Budget', 'A1']);
  act(() => void registerCellNamer('s1', () => 'B2', 'Costs'));
  expect([title.result.current, cell.result.current]).toEqual(['Costs', 'B2']);
});
