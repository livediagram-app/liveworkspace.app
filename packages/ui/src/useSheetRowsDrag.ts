'use client';

// A phone sheet whose rows scroll inside it, dragged by its handle and its rows (the Explorer's New menu,
// liveworkspace/docs/specs/004-index/one-explorer.md "The New menu's rows"). Pulling down from the top of the rows
// drags it too, it grows only as far as its rows need (giving a little and springing back when they all fit), a long
// drag down from its tallest closes it, and it moves by `transform` alone with no render per move (sheet-travel.ts).
// The rows, like the handle, must be the sheet's direct child. It leaves as every sheet does (useSheetDrag).
//
// Its own export (`@liveworkspace/ui/sheet-rows-drag`), never the package's index: the sheet that uses it loads it
// when it opens, so no page's first load carries it.

import { useEffect, useRef, useState } from 'react';
import { sheetRelease, SHEET_DISMISS_PX, useSheetDrag, type SheetDrag } from './useSheetDrag';
import { useSheetPull, type SheetLetGo } from './useSheetPull';

export { sheetExitTransition, SHEET_EXIT_MAX_MS } from './useSheetDrag';

// `rows` is the sheet's scrolling part, once mounted (null until then).
export function useSheetRowsDrag(onDismiss: () => void, rows: HTMLElement | null): SheetDrag {
  const drag = useSheetDrag(onDismiss);
  const [expanded, setExpanded] = useState(false);
  // Set the moment it starts to leave, before a render says so: nothing takes hold of it on its way out.
  const leaving = useRef(false);
  useEffect(() => {
    if (!drag.exiting) leaving.current = false;
  }, [drag.exiting]);

  const handleProps = useSheetPull(
    rows,
    () => !leaving.current,
    ({ travel, dy, speed }: SheetLetGo) => {
      const raised = travel.raised();
      // From its tallest, down past where it rests and on by as much as closes it from there: closed in one drag.
      const outcome =
        raised && dy > travel.room() + SHEET_DISMISS_PX
          ? 'dismiss'
          : sheetRelease(raised, dy, speed);
      if (outcome === 'dismiss') {
        leaving.current = drag.dismiss(travel.sheet, undefined, { dy: travel.offset(), speed });
        if (leaving.current) return;
      }
      travel.settle(outcome === 'expand' || (outcome === 'stay' && raised));
      setExpanded(travel.raised());
    },
  );

  // The sheet's place is sheet-travel's to write, all but its way out.
  return { ...drag, expanded, style: drag.exiting ? drag.style : {}, handleProps };
}
