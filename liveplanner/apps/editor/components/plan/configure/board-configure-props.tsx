'use client';

// What every Configure Board shares (a Board tab's, a slot board's; docs/specs/026-plan/board-layouts.md "Configure
// Board"): Layout first, the presets on Columns only (each sets swimlanes and card size, which Rows does not draw),
// and Fine-Tune headed by the layout.
import type { ReactNode } from 'react';
import type { ShapeElement } from '@liveplanner/project';
import { boardLayoutOf, normaliseBoardSetup } from '@liveplanner/items';
import { BoardLayoutPicker, layoutName } from './BoardLayoutPicker';
import { useBoardPresetCards } from './board-preset-cards';

export const BOARD_CONFIGURE_LINE = 'Pick how it looks, then fine-tune any part.';

export function useBoardConfigureProps(element: ShapeElement): {
  subtitle: string;
  before: ReactNode;
  presets: readonly ReactNode[] | undefined;
  fineTuneTitle: string;
} {
  const presets = useBoardPresetCards(element);
  const setup = normaliseBoardSetup(element.planBoard);
  const layout = setup ? boardLayoutOf(setup) : 'columns';
  return {
    subtitle: BOARD_CONFIGURE_LINE,
    before: <BoardLayoutPicker element={element} />,
    presets: layout === 'columns' ? presets : undefined,
    fineTuneTitle: `Fine-Tune ${layoutName(layout)}`,
  };
}
