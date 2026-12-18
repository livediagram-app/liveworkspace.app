'use client';

import type { KeyboardEvent } from 'react';
import type { PendingDraw } from '@/lib/draw-mode';
import { track } from '@/lib/telemetry';
import { PaletteTile, type PaletteTileActions } from './PaletteTileGrid';
import type { PaletteTileDef } from './palette-tile-defs';
import { Divider } from './strip-rail-items';

// Quick Pick on the category bar (docs/specs/007-editor/toolbar-layout.md "Quick Pick", Work Tracker 1923; the
// design's Keyed Tiles): five fixed slots straight after the selection mode, each the strip's own tile with its key in
// the corner, then a divider before the first category. A slot keeps its place and fades its new tile in, so nothing
// slides under the pointer; each tile presses, drags and names itself exactly as in its own category.

export function QuickPick({
  picks,
  actions,
  pendingDraw,
}: {
  picks: readonly PaletteTileDef[];
  actions: PaletteTileActions;
  pendingDraw: PendingDraw | null;
}) {
  if (picks.length === 0) return null;
  return (
    <>
      <div
        role="group"
        aria-label="Quick Pick"
        data-quick-pick=""
        className="flex shrink-0 items-center"
        onKeyDown={walk}
        // Counted as Quick Pick's own use; the element it places is counted as any tile's is.
        onClickCapture={(e) => {
          if ((e.target as Element).closest('button')) track('UI', 'Used', 'QuickPick');
        }}
      >
        {picks.map((def, slot) => (
          // Keyed by its place, its tile by its id: a new tile in a slot fades in where the old one was.
          <span key={slot} data-quick-pick-slot="" className="flex shrink-0">
            <span
              key={def.id}
              className="flex animate-fade-in motion-reduce:animate-none"
              data-quick-pick-tile={def.id}
            >
              <PaletteTile
                def={def}
                actions={actions}
                pendingDraw={pendingDraw}
                compact
                quickPick
              />
            </span>
          </span>
        ))}
      </div>
      <Divider />
    </>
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
