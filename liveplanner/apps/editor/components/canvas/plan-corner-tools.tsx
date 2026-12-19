'use client';

import { PlanCardsIcon, TrashIcon, lucideGlyph } from '@liveplanner/ui';
import { lucideSettings } from '@liveworkspace/icons/lucide';
import {
  CORNER_ORDER,
  type ClusterTool,
} from '@liveworkspace/workbench/components/chrome/cluster-tools';
import type { ConfigureKind } from '@/hooks/plan/configure-store';
import { TrashSegment } from './TrashClusterButton';

const ConfigureIcon = lucideGlyph(lucideSettings, 16);

// liveplanner's corner buttons as tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md "The corner's buttons
// are tools"; Work Tracker 1845): Card Types, the Trash and Board are in Tools' Canvas group, pinnable, and start
// pinned where and when their buttons showed, so the corner looks as it did until someone unpins one.
//
// Card Types and the Trash are an Editor's alone (docs/specs/026-plan/item-types.md "The Card Types panel", items.md
// "Trash"; Thomas, 2026-12-15: "I also wanted Card Types to be a tool, but only show it to Editors"): a Participant, a
// Viewer or a link visitor never sees them, in Tools or the bar.

const TYPES_LINE = "The kinds of card this plan's boards hold, and the fields each one has.";
const TRASH_LINE =
  'Drag a card here to put it out of the way; open it to restore cards or delete them for good.';
// The tab's Configure tool (docs/specs/026-plan/configure.md "Where it opens"): Board on a Board tab, Sheet, Form or
// Dashboard on theirs, each opening its Configure panel.
const CONFIGURE_TOOLS: Record<
  ConfigureKind,
  { id: string; label: string; line: string; tour: string }
> = {
  board: {
    id: 'board-settings',
    label: 'Board',
    line: 'Set up this board: its columns, swimlanes, sorting and cards.',
    tour: 'configure-board',
  },
  sheet: {
    id: 'sheet-settings',
    label: 'Sheet',
    line: 'Set up this sheet: presets, gridlines, cell sizes, freeze and its rules.',
    tour: 'configure-sheet',
  },
  form: {
    id: 'form-settings',
    label: 'Form',
    line: 'Set up this form: where responses go, taking them, its width and messages.',
    tour: 'configure-form',
  },
  dashboard: {
    id: 'dashboard-settings',
    label: 'Dashboard',
    line: 'Set up this dashboard: a layout, its rows and its background.',
    tour: 'configure-dashboard',
  },
};

export type PlanCornerToolsInput = {
  /** An Editor of the plan (not a Participant, a Viewer or a link visitor). */
  editor: boolean;
  /** The tab has something that shows cards (items.md "The Plan strip"). */
  tabShowsCards: boolean;
  /** How many cards the Trash holds: it is offered only while it holds one. */
  trashCount: number;
  /** A phone: the Trash's button never showed on one, so it waits in Tools there. */
  phone: boolean;
  /** The tab's surface Configure sets up (configure.md "Where it opens"), or null. */
  configurable: ConfigureKind | null;
  /** The open dock panel, and Configure's open state. */
  openPanel: string | null;
  configuring: boolean;
  onTogglePanel: (panel: 'card-types' | 'plan-trash', button: HTMLElement) => void;
  onConfigure: () => void;
};

/** The Plan tools the corner offers now, in its old order (Trash, Card Types; Configure joins Style's left). */
export function planCornerTools(p: PlanCornerToolsInput): ClusterTool[] {
  const tools: ClusterTool[] = [];
  if (p.editor && p.tabShowsCards && p.trashCount > 0) {
    const open = p.openPanel === 'plan-trash';
    const onToggle = (button: HTMLElement) => p.onTogglePanel('plan-trash', button);
    tools.push({
      id: 'plan-trash',
      label: 'Trash',
      description: TRASH_LINE,
      icon: <TrashIcon size={18} />,
      cornerOrder: CORNER_ORDER.pages,
      open,
      onToggle,
      pinnedByDefault: !p.phone,
      count: { value: p.trashCount, one: 'card', many: 'cards' },
      // Its own segment: the grey count and the drop-target hook (`data-plan-trash`).
      pinnedButton: ({ divided, onPress }) => (
        <TrashSegment divided={divided} popoverOpen={open} onTogglePopover={onPress} />
      ),
      segment: { label: 'Open the Trash', hoverTitle: 'Trash', hoverDescription: TRASH_LINE },
    });
  }
  if (p.editor && p.tabShowsCards)
    tools.push({
      id: 'card-types',
      label: 'Card Types',
      description: TYPES_LINE,
      icon: <PlanCardsIcon size={18} />,
      cornerOrder: CORNER_ORDER.pages + 1,
      open: p.openPanel === 'card-types',
      onToggle: (button) => p.onTogglePanel('card-types', button),
      segment: {
        label: 'Open Card Types',
        name: 'Card Types',
        hoverTitle: 'Card Types',
        hoverDescription: TYPES_LINE,
        dataTourId: 'card-types',
      },
    });
  if (p.configurable) {
    const t = CONFIGURE_TOOLS[p.configurable];
    tools.push({
      id: t.id,
      label: t.label,
      description: t.line,
      icon: <ConfigureIcon />,
      cornerOrder: CORNER_ORDER.board,
      open: p.configuring,
      onToggle: () => p.onConfigure(),
      segment: {
        label: t.label,
        name: t.label,
        hoverTitle: t.label,
        hoverDescription: t.line,
        dataTourId: t.tour,
      },
    });
  }
  return tools;
}
