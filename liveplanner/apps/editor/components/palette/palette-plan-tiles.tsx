// Plan's tiles (docs/specs/026-plan/plan-mode.md "Starting a board"): a board per preset, then the views, the
// sheets and the Dashboard's tiles (a board's widgets are added from its header's +,
// docs/specs/026-plan/board-widgets.md). Made from the presets, so a new preset is a tile with no edit here. Spread
// into PALETTE_TILES.
import { PLAN_BOARD_PRESETS, type PlanBoardPresetId } from '@liveplanner/items';
import { PlanBoardTileArt } from '@/components/plan/plan-tile-art';
import type { PaletteTileDef } from './palette-tile-defs';
import { PLAN_VIEW_TILES } from './palette-plan-view-tiles';
import { DASHBOARD_CARD_TILES, DASHBOARD_EMBED_TILE } from './palette-dashboard-tiles';
import { PLAN_SHEET_TILES } from './palette-plan-sheet-tiles';

const GLYPH_PX = 18;

// The boards Plan offers, in the order they are reached for, with what each is for. One list for a Dashboard slot's
// New Board and Start Planning; All Cards is always last (docs/specs/026-plan/plan-mode.md "Starting a board").
export const PLAN_BOARD_TILES: {
  preset: PlanBoardPresetId;
  caption: string;
  description: string;
}[] = [
  {
    preset: 'blank',
    caption: 'Board',
    description: 'An empty board: name its first column and build it your way.',
  },
  {
    preset: 'kanban',
    caption: 'Kanban',
    description:
      'A Kanban Board of Tasks and Actions: Backlog to Done, with WIP limits on the busy columns.',
  },
  {
    preset: 'todo',
    caption: 'To-Do List',
    description: 'Actions to tick off in rows, from To Do to Done.',
  },
  {
    preset: 'sprint',
    caption: 'Sprint',
    description:
      'A Sprint Board of Stories, Tasks and Bugs, a row per person and estimates on every card.',
  },
  {
    preset: 'retro',
    caption: 'Retro',
    description: 'A Retro Board: Notes stay hidden until you reveal them, then everyone votes.',
  },
  {
    preset: 'roadmap',
    caption: 'Roadmap',
    description: 'Projects on Now, Next and Later.',
  },
  {
    preset: 'bug-triage',
    caption: 'Bug Triage',
    description: 'Bugs from New to Fixed, a row per priority.',
  },
  {
    preset: 'weekly',
    caption: 'Week',
    description: 'A column a day, Monday to Friday.',
  },
  {
    preset: 'archive',
    caption: 'Archive',
    description:
      'Every archived card in rows, out of the way of the other boards, ready to restore.',
  },
  {
    preset: 'all-cards',
    caption: 'All Cards',
    description:
      'Every card in the plan in rows, a section per status: nothing lost between boards.',
  },
];

export const PLAN_TILES: PaletteTileDef[] = [
  ...PLAN_BOARD_TILES.map((b): PaletteTileDef => ({
    id: `plan:board-${b.preset}`,
    section: 'plan-boards',
    label: `Add ${PLAN_BOARD_PRESETS[b.preset].label}`,
    caption: b.caption,
    description: b.description,
    action: { type: 'shape', kind: 'plan-board', plan: b.preset },
    icon: <PlanBoardTileArt size={GLYPH_PX} preset={b.preset} />,
  })),
  // Metrics and visualisations (docs/specs/026-plan/plan-views.md): plan views placed on the canvas.
  ...PLAN_VIEW_TILES,
  ...PLAN_SHEET_TILES,
  DASHBOARD_EMBED_TILE,
  ...DASHBOARD_CARD_TILES,
];
