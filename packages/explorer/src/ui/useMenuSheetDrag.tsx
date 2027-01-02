'use client';

// The drag of the New menu's phone sheet, from a chunk of its own fetched as the sheet opens, so the Explorer's first
// load never carries it (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and limits"). The sheet
// is drawn whole at once and nothing in it changes as the code arrives: until then, and if it never does, its handle
// and heading do nothing and it is closed by a tap, as ever.

import { useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import type { SheetDrag } from '@liveworkspace/ui';
import { loadMenuSheetDrag } from './menu-sheet-drag-loader';
import type { MenuSheetDragProps, MenuSheetLeaving } from './MenuSheetDrag';

export function useMenuSheetDrag(
  sheet: boolean,
  rows: HTMLElement | null,
  onDismiss: () => void,
): {
  /** For the handle and the heading. */
  handleProps: SheetDrag['handleProps'];
  /** How the sheet and the page behind are drawn as it slides away; null until then. */
  leaving: MenuSheetLeaving | null;
  /** Drawn inside the sheet: nothing on screen. */
  dragger: ReactNode;
} {
  const [Dragger, setDragger] = useState<ComponentType<MenuSheetDragProps> | null>(null);
  const [leaving, setLeaving] = useState<MenuSheetLeaving | null>(null);
  const handlersRef = useRef<SheetDrag['handleProps'] | null>(null);
  // The same for the sheet's life, passing each event to the drag once it is here.
  const [handleProps] = useState<SheetDrag['handleProps']>(() => ({
    onPointerDown: (e) => handlersRef.current?.onPointerDown(e),
    onPointerMove: (e) => handlersRef.current?.onPointerMove(e),
    onPointerUp: (e) => handlersRef.current?.onPointerUp(e),
    onPointerCancel: (e) => handlersRef.current?.onPointerCancel(e),
  }));

  useEffect(() => {
    if (!sheet) return;
    let open = true;
    void loadMenuSheetDrag().then((loaded) => {
      if (open && loaded) setDragger(() => loaded);
    });
    return () => {
      open = false;
    };
  }, [sheet]);

  return {
    handleProps,
    leaving: sheet ? leaving : null,
    dragger:
      sheet && Dragger ? (
        <Dragger
          rows={rows}
          onDismiss={onDismiss}
          handlersRef={handlersRef}
          onLeaving={setLeaving}
        />
      ) : null,
  };
}
