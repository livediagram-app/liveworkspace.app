// Align and Distribute on the canvas (docs/specs/008-canvas/align-and-distribute.md): what holds still, what a
// selection may run, the box one element aligns to, and the board after the action. Pure; useAlignSelection commits
// the result as one step. The geometry is the shared @liveworkspace/element-model/align-distribute.
import {
  alignCarriedMoves,
  alignMoves,
  alignUnits,
  applyAlignMoves,
  distributeMoves,
  drawnBounds,
  elementsOnLockedPages,
  isBoxed,
  pageAt,
  pageScreenRect,
  stackedElementIds,
  type AlignEdge,
  type AlignMove,
  type DistributeAxis,
  type Element,
  type ElementId,
  type LaidOutPage,
  type Layer,
} from '@livedesign/design';
import { lockedElementIds } from '@/lib/locked-element-ids';

export type AlignAction =
  { kind: 'align'; edge: AlignEdge } | { kind: 'distribute'; axis: DistributeAxis };

export type AlignRect = { x: number; y: number; width: number; height: number };

/** What never moves: a locked element, everything on a locked layer or a locked page, and what a stack lays out
 *  (the stack owns its members' places and would put them straight back). */
export function alignHeldIds(
  elements: Element[],
  layers: Layer[] | undefined,
  pages: readonly LaidOutPage[],
): Set<ElementId> {
  const held = lockedElementIds(elements, layers);
  for (const id of elementsOnLockedPages(elements, pages)) held.add(id);
  for (const id of stackedElementIds(elements)) held.add(id);
  return held;
}

/** The box one selected element aligns to: the page under its centre (a wireframe page's screen, any other page's
 *  sheet). Null off every page, and for an arrow. */
export function alignPageTarget(
  element: Element | undefined,
  pages: readonly LaidOutPage[],
): AlignRect | null {
  if (!element || !isBoxed(element) || pages.length === 0) return null;
  const b = drawnBounds(element);
  const page = pageAt(pages, { x: b.x + b.width / 2, y: b.y + b.height / 2 });
  return page ? pageScreenRect(page) : null;
}

/** Which actions the selection offers: Align with two or more selected, or one on a page; Distribute with three or
 *  more. */
export function alignChoices(
  selectionCount: number,
  onPage: boolean,
): { align: boolean; distribute: boolean; toPage: boolean } {
  const toPage = selectionCount === 1 && onPage;
  return { align: selectionCount >= 2 || toPage, distribute: selectionCount >= 3, toPage };
}

/** The moves an action makes: each unit's own shift. Empty when nothing would move. */
export function alignActionMoves(
  elements: Element[],
  selectedIds: ReadonlySet<ElementId>,
  action: AlignAction,
  held: ReadonlySet<ElementId>,
  target: AlignRect | null,
): Map<ElementId, AlignMove> {
  const units = alignUnits(elements, selectedIds, held);
  return action.kind === 'align'
    ? alignMoves(units, action.edge, target)
    : distributeMoves(units, action.axis);
}

/** The board after an action, and the ids it moved (what the arrow rebind looks at). The board itself, and no ids,
 *  when nothing moves. */
export function alignedElements(
  elements: Element[],
  selectedIds: ReadonlySet<ElementId>,
  action: AlignAction,
  held: ReadonlySet<ElementId>,
  target: AlignRect | null,
): { elements: Element[]; movedIds: Set<ElementId> } {
  const moves = alignActionMoves(elements, selectedIds, action, held, target);
  if (moves.size === 0) return { elements, movedIds: new Set() };
  const movedIds = new Set(alignCarriedMoves(elements, moves, held).keys());
  return { elements: applyAlignMoves(elements, moves, held), movedIds };
}

/** Every action, in the menus' order, with its name and its key (docs/specs/008-canvas/align-and-distribute.md
 *  "Keys"): Alt with the letter, Alt+Shift for the two Distribute actions, as Figma binds them. One list for the menus,
 *  the command palette, the key handler and the Keyboard settings. */
export const ALIGN_ITEMS: readonly {
  action: AlignAction;
  label: string;
  code: `Key${string}`;
  shift: boolean;
}[] = [
  { action: { kind: 'align', edge: 'left' }, label: 'Align Left', code: 'KeyA', shift: false },
  { action: { kind: 'align', edge: 'centre' }, label: 'Align Centre', code: 'KeyH', shift: false },
  { action: { kind: 'align', edge: 'right' }, label: 'Align Right', code: 'KeyD', shift: false },
  { action: { kind: 'align', edge: 'top' }, label: 'Align Top', code: 'KeyW', shift: false },
  { action: { kind: 'align', edge: 'middle' }, label: 'Align Middle', code: 'KeyV', shift: false },
  { action: { kind: 'align', edge: 'bottom' }, label: 'Align Bottom', code: 'KeyS', shift: false },
  {
    action: { kind: 'distribute', axis: 'horizontal' },
    label: 'Distribute Horizontally',
    code: 'KeyH',
    shift: true,
  },
  {
    action: { kind: 'distribute', axis: 'vertical' },
    label: 'Distribute Vertically',
    code: 'KeyV',
    shift: true,
  },
];

/** An action's key as the menus and the Keyboard settings show it: ⌥A, ⌥⇧H. */
export function alignKeys(item: (typeof ALIGN_ITEMS)[number]): string[] {
  const letter = item.code.slice(3);
  return item.shift ? ['⌥', '⇧', letter] : ['⌥', letter];
}

/** The telemetry type an action sends (Element · Changed), a closed set. */
export const ALIGN_TELEMETRY: Record<AlignEdge | DistributeAxis, string> = {
  left: 'AlignLeft',
  centre: 'AlignCentre',
  right: 'AlignRight',
  top: 'AlignTop',
  middle: 'AlignMiddle',
  bottom: 'AlignBottom',
  horizontal: 'DistributeHorizontally',
  vertical: 'DistributeVertically',
};
