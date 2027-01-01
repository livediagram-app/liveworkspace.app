'use client';

// More Tools (docs/specs/023-draw-mode/draw-mode.md "When the bar is too wide"): the drawing tools a
// bar too wide for its room folded, one row of tiles in bar order, each as the bar shows it (icon,
// name, key) and the one in hand marked. A press arms the tool and closes the menu; a press on the
// tool already in hand opens its own flyout in the menu's place, pointing at More Tools. Where even the
// bar with every tool folded was too wide, Settings and Shapes are here too, named, on a row of their own.

import type { WhiteboardDockModel } from '@/hooks/canvas/useWhiteboard';
import { foldedInBarOrder, type DockOpener, type FoldableTool } from '@/lib/whiteboard-dock-fold';
import { WHITEBOARD_TOOL_KEYS } from '@/hooks/canvas/editor-shortcut-keys';
import { shapeInHand, useDrawingTools } from './drawing-tools';
import type { DockFlyoutApi } from './useDockFlyout';
import { FlyoutOption } from './WhiteboardFlyout';
import { SettingsGlyph, ShapesGlyph } from './whiteboard-icons';

// More Tools' own button, which a flyout opened from here hangs off.
const moreButton = () =>
  document.querySelector<HTMLElement>('[data-whiteboard-dock] [data-dock-item="more"]');

export function MoreToolsFlyout({
  model,
  ink,
  folded,
  openers,
  fly,
  pickAndClose,
}: {
  model: WhiteboardDockModel;
  ink: string;
  folded: ReadonlySet<FoldableTool>;
  openers: readonly DockOpener[];
  fly: DockFlyoutApi;
  pickAndClose: (pick: () => void) => void;
}) {
  const specOf = useDrawingTools(model, ink);
  const tools = foldedInBarOrder(
    model.prefs.pens.map((p) => p.id),
    folded,
  );
  const toolRow = (
    <div role="group" aria-label="Folded tools" className="flex gap-1">
      {tools.map((tool) => {
        const spec = specOf(tool);
        if (!spec) return null;
        return (
          <FlyoutOption
            key={tool}
            label={spec.label}
            shortcut={spec.shortcut}
            selected={spec.inHand}
            onPick={() => {
              const opener = moreButton();
              if (spec.flyout && spec.inHand && opener) fly.open(spec.flyout, opener);
              else pickAndClose(spec.arm);
            }}
          >
            {spec.icon}
          </FlyoutOption>
        );
      })}
    </div>
  );
  if (openers.length === 0) return toolRow;
  const openOn = (kind: DockOpener) => {
    const opener = moreButton();
    if (opener) fly.open(kind, opener);
  };
  return (
    <div className="flex flex-col gap-2">
      {toolRow}
      <div
        data-folded-openers=""
        className="flex gap-1 border-t border-slate-200 pt-2 dark:border-slate-700"
      >
        {openers.includes('shapes') ? (
          <FlyoutOption
            wide
            label="Shapes"
            shortcut={WHITEBOARD_TOOL_KEYS.shapes}
            selected={shapeInHand(model)}
            onPick={() => openOn('shapes')}
          >
            <ShapesGlyph />
            Shapes
          </FlyoutOption>
        ) : null}
        {openers.includes('settings') ? (
          <FlyoutOption wide label="Settings" selected={false} onPick={() => openOn('settings')}>
            <SettingsGlyph />
            Settings
          </FlyoutOption>
        ) : null}
      </div>
    </div>
  );
}
