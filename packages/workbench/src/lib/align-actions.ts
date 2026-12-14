// Align and Distribute in every canvas editor (liveworkspace/docs/specs/022-interface-design/align-and-distribute.md):
// the actions, their names and keys, what a selection offers, the key that asks for one, the command palette's
// entries and the board after an action. Pure; useAlignSelection commits the result as one step. The geometry is
// @liveworkspace/element-model/align-distribute.
import {
  alignCarriedMoves,
  alignMoves,
  alignUnits,
  applyAlignMoves,
  distributeMoves,
  type AlignEdge,
  type DistributeAxis,
} from '@liveworkspace/element-model/align-distribute';
import type { Element, ElementId } from '@liveworkspace/element-model/element';
import { altGraphHeld } from './composed-key';
import type { Selection } from './selection-store';
import type { ShortcutSection } from './shortcut-sections';

export type { AlignEdge, DistributeAxis };
// The box, align and distribute moves over plain units ({ id, box, held }), for an editor that builds its own units
// (livehuddle: its pieces are not element-model's, and its Rooms carry what is theirs).
export {
  alignMoves,
  distributeMoves,
  type AlignMove,
  type AlignUnit,
} from '@liveworkspace/element-model/align-distribute';

export type AlignAction =
  { kind: 'align'; edge: AlignEdge } | { kind: 'distribute'; axis: DistributeAxis };

export type AlignRect = { x: number; y: number; width: number; height: number };

export type AlignItem = {
  action: AlignAction;
  label: string;
  code: `Key${string}`;
  shift: boolean;
};

/** Every action, in the menus' order, with its name and its key: Alt with the letter, Alt+Shift for the two
 *  Distribute actions, as Figma binds them. One list for the menus, the command palette, the key handler and the
 *  Keyboard settings of every editor. */
export const ALIGN_ITEMS: readonly AlignItem[] = [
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
export function alignKeys(item: AlignItem): string[] {
  const letter = item.code.slice(3);
  return item.shift ? ['⌥', '⇧', letter] : ['⌥', letter];
}

/** The Keyboard settings' section, from the one list the menus read. */
export const ALIGN_SHORTCUT_SECTION: ShortcutSection = {
  heading: 'Align & distribute',
  rows: ALIGN_ITEMS.map((item) => ({ keys: alignKeys(item), label: item.label })),
};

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

/** The telemetry type of one action. */
export const alignTelemetryType = (action: AlignAction): string =>
  ALIGN_TELEMETRY[action.kind === 'align' ? action.edge : action.axis];

/** Which actions the selection offers: Align with two or more selected, or one on a page (an editor with pages);
 *  Distribute with three or more. */
export function alignChoices(
  selectionCount: number,
  onPage = false,
): { align: boolean; distribute: boolean; toPage: boolean } {
  const toPage = selectionCount === 1 && onPage;
  return { align: selectionCount >= 2 || toPage, distribute: selectionCount >= 3, toPage };
}

/** The Align or Distribute action a key asks for: Alt (never AltGr, Cmd or Ctrl) with an action's letter, and Shift
 *  for the two Distribute actions. Matched on `code`, as Alt (Option) turns the letter into another character on a
 *  Mac. */
export function alignActionForKey(
  e: Pick<KeyboardEvent, 'code' | 'altKey' | 'shiftKey' | 'metaKey' | 'ctrlKey'> & {
    getModifierState?: (key: 'AltGraph') => boolean;
  },
): AlignAction | null {
  if (!e.altKey || e.metaKey || e.ctrlKey || altGraphHeld({ ...e, key: '' })) return null;
  return ALIGN_ITEMS.find((i) => i.code === e.code && i.shift === e.shiftKey)?.action ?? null;
}

/** The selected ids as one set: the multi-selection, else the single selection. */
export function alignSelectedIds(s: Selection): Set<string> {
  if (s.multiSelectedIds.size > 0) return new Set(s.multiSelectedIds);
  return s.selectedId ? new Set([s.selectedId]) : new Set();
}

export type AlignCommand = { id: string; name: string; keywords: string; action: AlignAction };

/** The command palette's entries: the menus' rows by the same names, "… to Page" for one element on a page. None
 *  when the selection offers nothing. */
export function alignCommands(choices: {
  align?: boolean;
  distribute?: boolean;
  toPage?: boolean;
}): AlignCommand[] {
  if (!choices.align) return [];
  const out: AlignCommand[] = [];
  for (const item of ALIGN_ITEMS) {
    const { action } = item;
    if (action.kind === 'distribute' && (!choices.distribute || choices.toPage)) continue;
    out.push({
      id: action.kind === 'align' ? `align-${action.edge}` : `distribute-${action.axis}`,
      name: choices.toPage ? `${item.label} to Page` : item.label,
      keywords:
        action.kind === 'align'
          ? `align line up arrange edge ${action.edge} ${action.edge === 'centre' ? 'center' : ''} selection`
          : `distribute space evenly spacing gaps arrange even ${action.axis} selection`,
      action,
    });
  }
  return out;
}

/** The board after an action, and the ids it moved (what an arrow rebind looks at). The board itself, and no ids,
 *  when nothing moves. `target` is the box one element aligns to (its page); null aligns the members to each other. */
export function alignedElements<E extends Element>(
  elements: E[],
  selectedIds: ReadonlySet<ElementId>,
  action: AlignAction,
  held: ReadonlySet<ElementId>,
  target: AlignRect | null = null,
): { elements: E[]; movedIds: Set<ElementId> } {
  const units = alignUnits(elements, selectedIds, held);
  const moves =
    action.kind === 'align'
      ? alignMoves(units, action.edge, target)
      : distributeMoves(units, action.axis);
  if (moves.size === 0) return { elements, movedIds: new Set() };
  const movedIds = new Set(alignCarriedMoves(elements, moves, held).keys());
  return { elements: applyAlignMoves(elements, moves, held), movedIds };
}
