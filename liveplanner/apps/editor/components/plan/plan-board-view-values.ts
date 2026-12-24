// What PlanBoardView hands the parts of the board it draws (PlanBoardViewHeader, PlanBoardGrid,
// PlanBoardColumnHeads): this render's values, read as they were when the board drew them all itself.
import type { Dispatch, RefObject, SetStateAction } from 'react';
import type { ShapeElement } from '@liveplanner/project';
import type {
  BoardProjection,
  Item,
  ItemTypeDef,
  LaneHead,
  PlanBoardSetup,
  QuickFilter,
} from '@liveplanner/items';
import type { usePlanBoardDrop } from '@/hooks/plan/usePlanBoardDrop';
import type { useBoardCollapsed } from '@/hooks/plan/useBoardCollapsed';
import type { SlotSettingsValue } from '@/components/plan/dashboard/slot-menu';
import type { PlanContextValue } from './PlanContext';
import type { PlanPalette } from './plan-palette';
import type { ColumnTone } from './column-tones';
import type { boardLook } from './phone-board';
import type { useColumnReorder } from './useColumnReorder';
import type { CellCardsBase } from './PlanBoardCellCards';
import type { NewCard } from './card-template-start';
import type { EntryAdd } from './CardEntryBox';
import type { usePlanTextScale } from './PlanTextScaleContext';
import type { useBoardSelection } from '@/hooks/plan/useBoardSelection';
import type { pickableStatuses } from './column-status-picks';

// A cell's open title box: its column's status, its lane, and the card a chip started it with (its type, a template).
export type EntryCell = { status: string; laneKey: string; start?: NewCard };

export interface PlanBoardViewValues {
  element: ShapeElement;
  plan: PlanContextValue | undefined;
  setup: PlanBoardSetup;
  // The board draws as Rows (docs/specs/026-plan/board-layouts.md): its projection's lanes are its sections.
  rows: boolean;
  projection: BoardProjection;
  palette: PlanPalette;
  types: readonly ItemTypeDef[];
  items: ReadonlyMap<string, Item>;
  statusNames: ReadonlyMap<string, string> | undefined;
  shownItems: readonly Item[];
  addTypes: ItemTypeDef[];
  self: PlanContextValue['self'];
  slot: SlotSettingsValue | null;
  look: ReturnType<typeof boardLook>;
  interactive: boolean;
  simplified: boolean;
  selected: boolean;
  maximised: boolean;
  filled: boolean;
  phone: boolean;
  canEdit: boolean;
  canEditCards: boolean;
  setUpHere: boolean;
  configuredFromCluster: boolean;
  quick: QuickFilter;
  setQuick: (q: QuickFilter) => void;
  // Clears the board's filter for everyone at once (FilterEmptyHint's Show All).
  showAll: () => void;
  // Whether this person changes the board's filter (an Editor or a Participant; a Viewer only sees it).
  canFilter: boolean;
  columnName: (s: string) => string;
  gridRef: RefObject<HTMLDivElement | null>;
  slotBoard: boolean;
  columnTemplate: string;
  lanes: LaneHead[];
  withLanes: boolean;
  collapse: ReturnType<typeof useBoardCollapsed>;
  collapsed: ReturnType<typeof useBoardCollapsed>['lanes'];
  shutColumns: ReadonlySet<string>;
  canCollapse: boolean;
  firstOpenLane: number;
  frameColumn: ((header: HTMLElement) => void) | null;
  addInHead: boolean;
  mayAdd: boolean;
  // The cell whose title box is open (docs/specs/026-plan/plan-board.md "Add a card").
  adding: EntryCell | null;
  startAdding: (cell: EntryCell) => void;
  closeAdding: (how: 'cancel' | 'done') => void;
  addInto: (status: string, lane: LaneHead | undefined, cell: readonly Item[]) => EntryAdd;
  // Add from Photo on each cell (docs/specs/026-plan/card-from-photo.md "Where it starts"); null where it isn't offered.
  photo: {
    aiOn: boolean;
    blocked: 'offline-plan' | 'offline' | null;
    open: (
      status: string,
      lane: LaneHead | undefined,
      cell: readonly Item[],
      photo?: { file: File; more: boolean },
    ) => void;
  } | null;
  toneOf: (id: string) => ColumnTone | { palette: PlanPalette; bar: undefined };
  toggleColumn: (columnId: string) => void;
  reorder: ReturnType<typeof useColumnReorder>;
  held: ReturnType<typeof usePlanBoardDrop>['incoming'];
  empty: boolean;
  // The board's filter hides every card it holds, for this viewer, off a phone and a Dashboard slot (FilterEmptyHint).
  filterHidesAll: boolean;
  loading: boolean;
  shipColumnId: string | undefined;
  cellBase: CellCardsBase;
  busy: boolean;
  // The frame's own (PlanBoardFrame).
  boardRef: RefObject<HTMLDivElement | null>;
  // The card that takes focus once the board redraws (a key's move).
  focusNextRef: RefObject<string | null>;
  bodyRef: RefObject<HTMLDivElement | null>;
  cardSize: CellCardsBase['cardSize'];
  radius: string;
  cornerVars: React.CSSProperties;
  fontFamily: string | undefined;
  textScale: ReturnType<typeof usePlanTextScale>;
  selection: ReturnType<typeof useBoardSelection>;
  menu: PlanBoardMenu | null;
  setMenu: Dispatch<SetStateAction<PlanBoardMenu | null>>;
  drag: ReturnType<typeof usePlanBoardDrop>['drag'];
  dragging: ReturnType<typeof usePlanBoardDrop>['drag']['drag'];
  fullSetup: PlanBoardSetup | null;
  pickable: ReturnType<typeof pickableStatuses>;
}

// A card's right-click menu (PlanCardMenu): the card and where it was asked for.
export interface PlanBoardMenu {
  itemId: string;
  at: { x: number; y: number };
}
