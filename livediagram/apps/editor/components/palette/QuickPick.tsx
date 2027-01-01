'use client';

import { useState, type KeyboardEvent, type ReactNode } from 'react';
import { useLongPress } from '@liveworkspace/workbench/hooks/ui/useLongPress';
import type { PendingDraw } from '@/lib/draw-mode';
import { track } from '@/lib/telemetry';
import { PaletteTile, type PaletteTileActions } from './PaletteTileGrid';
import { tileDisplayName, type PaletteTileDef } from './palette-tile-defs';
import { QuickPickMenu } from './QuickPickMenu';

// Quick Pick on the category bar (docs/specs/007-editor/toolbar-layout.md "Quick Pick", Work Tracker 1923; the
// design's Keyed Tiles): five fixed slots straight after the selection mode, each the strip's own tile with its key in
// the corner, on one soft tray that parts them from the categories (Work Tracker 2072). A slot keeps its place and fades its new tile in, so nothing
// slides under the pointer; each tile presses, drags and names itself exactly as in its own category. A right-click, a
// long press or Shift+F10 on a pick opens its menu, Remove From Quick Pick (Work Tracker 1986).

// A faint wash of the brand ramp with a hairline edge, which a themed tab retargets (useEditorAccent). Lighter than the
// Selection Mode button beside it and than an armed tile, so the group never looks pressed.
const QUICK_PICK_TRAY =
  'rounded-lg bg-brand-50/60 ring-1 ring-inset ring-brand-100 dark:bg-brand-500/[0.08] dark:ring-brand-500/20';

type MenuAt = { def: PaletteTileDef; at: { x: number; y: number } };

export function QuickPick({
  picks,
  actions,
  pendingDraw,
  onRemove,
}: {
  picks: readonly PaletteTileDef[];
  actions: PaletteTileActions;
  pendingDraw: PendingDraw | null;
  // Takes a pick out of this mode's Quick Pick until it is used again.
  onRemove: (def: PaletteTileDef) => void;
}) {
  const [menu, setMenu] = useState<MenuAt | null>(null);
  if (picks.length === 0) return null;
  return (
    <>
      <div
        role="group"
        aria-label="Quick Pick"
        data-quick-pick=""
        className={`ml-0.5 mr-1 flex shrink-0 items-center phone:ml-0 ${QUICK_PICK_TRAY}`}
        onKeyDown={walk}
        // Counted as Quick Pick's own use; the element it places is counted as any tile's is.
        onClickCapture={(e) => {
          if ((e.target as Element).closest('button')) track('UI', 'Used', 'QuickPick');
        }}
      >
        {picks.map((def, slot) => (
          // Keyed by its place, its tile by its id: a new tile in a slot fades in where the old one was.
          <span
            key={slot}
            data-quick-pick-slot=""
            // Measured with the bar, so the picks can fold into More (useBarFolds).
            data-category-bar-quick=""
            className="flex shrink-0"
          >
            <PickHold
              key={def.id}
              def={def}
              menuOpen={menu !== null}
              onMenu={(at) => setMenu({ def, at })}
            >
              {(hintOff) => (
                <PaletteTile
                  def={def}
                  actions={actions}
                  pendingDraw={pendingDraw}
                  compact
                  quickPick
                  hintOff={hintOff}
                />
              )}
            </PickHold>
          </span>
        ))}
      </div>
      {menu ? (
        <QuickPickMenu
          at={menu.at}
          name={tileDisplayName(menu.def)}
          onRemove={() => {
            track('UI', 'Removed', 'QuickPick');
            onRemove(menu.def);
          }}
          onClose={() => setMenu(null)}
        />
      ) : null}
    </>
  );
}

// One pick, held in a span that fades it in and opens its menu: a right-click at the pointer, a long press on a touch
// screen at the finger (its lift presses nothing), Shift+F10 or the Menu key under the focused pick.
//
// Its hover card stays shut while the menu is open, so the card never hangs over the menu or the sheet. On a touch
// screen the card only ever opens from a long press, and a long press on a pick is its menu, so a touched pick keeps
// its card shut until a mouse or pen comes over it again (HoverCard `disabled`, through the tile's `hintOff`).
function PickHold({
  def,
  menuOpen,
  onMenu,
  children,
}: {
  def: PaletteTileDef;
  menuOpen: boolean;
  onMenu: (at: { x: number; y: number }) => void;
  children: (hintOff: boolean) => ReactNode;
}) {
  const longPress = useLongPress((x, y) => onMenu({ x, y }));
  const [touched, setTouched] = useState(false);
  return (
    <span
      className="flex animate-fade-in motion-reduce:animate-none"
      data-quick-pick-tile={def.id}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onMenu({ x: e.clientX, y: e.clientY });
      }}
      onPointerDown={(e) => {
        if (e.pointerType === 'touch') setTouched(true);
        longPress.onPointerDown(e);
      }}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') setTouched(false);
      }}
      onKeyDown={(e) => {
        if (!((e.shiftKey && e.key === 'F10') || e.key === 'ContextMenu')) return;
        e.preventDefault();
        e.stopPropagation();
        const box = e.currentTarget.getBoundingClientRect();
        onMenu({ x: box.left, y: box.bottom });
      }}
    >
      {children(menuOpen || touched)}
    </span>
  );
}

// The arrow keys walk the picks; Right from the last moves on to the first category, as the bar's own keys carry on.
function walk(e: KeyboardEvent<HTMLDivElement>) {
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
  if (!step) return;
  const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button')];
  const at = buttons.indexOf(e.target as HTMLButtonElement);
  if (at < 0) return;
  e.preventDefault();
  const next = buttons[at + step];
  if (next) return next.focus();
  if (step > 0) {
    e.currentTarget
      .closest('[data-toolbar-palette]')
      ?.querySelector<HTMLElement>('[data-category-bar-button]')
      ?.focus();
  } else {
    buttons[buttons.length - 1]?.focus();
  }
}
