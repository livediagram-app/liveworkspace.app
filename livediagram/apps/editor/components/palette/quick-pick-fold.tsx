'use client';

// Quick Pick in a strip too narrow for it (docs/specs/007-editor/toolbar-layout.md "The strip's room", Work Tracker
// 2181): which picks stay on the strip, and the rows the rest become in More.
import type { MoreTool } from '@liveworkspace/workbench/components/palette/CategoryBarMore';
import type { PendingDraw } from '@/lib/draw-mode';
import { track } from '@/lib/telemetry';
import { tileActive, tileHandler, type PaletteTileActions } from './PaletteTileGrid';
import { tileDisplayName, type PaletteTileDef } from './palette-tile-defs';

/** The picks the strip shows and the ones More lists, with room for `shown` of them (null: all). The armed pick is
 *  never hidden while any shows: past the last one that stays, it takes that one's place. */
export function splitPicks(
  picks: readonly PaletteTileDef[],
  shown: number | null,
  pendingDraw: PendingDraw | null,
): { onStrip: readonly PaletteTileDef[]; folded: readonly PaletteTileDef[] } {
  if (shown === null || shown >= picks.length) return { onStrip: picks, folded: [] };
  const armed = picks.findIndex((def) => tileActive(def, pendingDraw));
  const onStrip =
    shown > 0 && armed >= shown
      ? [...picks.slice(0, shown - 1), picks[armed]!]
      : picks.slice(0, shown);
  return { onStrip, folded: picks.filter((def) => !onStrip.includes(def)) };
}

/** The folded picks as More's rows: each does what its tile does, its key beside its name. */
export function quickMoreTools(
  folded: readonly PaletteTileDef[],
  actions: PaletteTileActions,
  pendingDraw: PendingDraw | null,
): MoreTool[] {
  return folded.map((def) => ({
    id: def.id,
    label: tileDisplayName(def),
    icon: def.icon,
    shortcut: def.shortcut,
    active: tileActive(def, pendingDraw),
    onChoose: () => {
      track('UI', 'Used', 'QuickPick');
      tileHandler(def, actions, pendingDraw)();
    },
  }));
}
