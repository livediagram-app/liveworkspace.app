'use client';

// The New menu's phone sheet taken hold of (useMenuSheetDrag, which loads this): the shared drag, given the sheet's
// rows. It draws nothing; it hands the handle's events back and says how the sheet leaves.

import { useLayoutEffect, type CSSProperties, type RefObject } from 'react';
import type { SheetDrag } from '@liveworkspace/ui';
import {
  sheetExitTransition,
  SHEET_EXIT_MAX_MS,
  useSheetRowsDrag,
} from '@liveworkspace/ui/sheet-rows-drag';

export type MenuSheetLeaving = { sheet: CSSProperties; scrim: CSSProperties };

export type MenuSheetDragProps = {
  rows: HTMLElement | null;
  onDismiss: () => void;
  handlersRef: RefObject<SheetDrag['handleProps'] | null>;
  onLeaving: (leaving: MenuSheetLeaving | null) => void;
};

export function MenuSheetDrag({ rows, onDismiss, handlersRef, onLeaving }: MenuSheetDragProps) {
  const { handleProps, exiting, style } = useSheetRowsDrag(onDismiss, rows);

  useLayoutEffect(() => {
    handlersRef.current = handleProps;
    return () => {
      handlersRef.current = null;
    };
  });

  // Once as it starts to leave: the exit's style is settled by then.
  useLayoutEffect(() => {
    if (!exiting) return;
    onLeaving({
      sheet: style,
      scrim: { opacity: 0, transition: sheetExitTransition('opacity', SHEET_EXIT_MAX_MS) },
    });
    return () => onLeaving(null);
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- `style` is a new object each render, the same while leaving
  }, [exiting, onLeaving]);

  return null;
}
