// liveplanner's off-canvas marks (liveworkspace/docs/specs/011-workbench/peer-activity.md "Off the canvas"): a card or
// a sheet cell a person or their agent changed, from the api's relayed write that names them (`by`). Our own writes,
// echoed back under our own id, mark nothing, unless an agent made them through our token (`agent`); nor does a
// write that names nobody (an import, a form).
import type { ItemsRoomOp, SheetsRoomOp } from '@liveplanner/api-schema';
import type { RevealKind } from '@liveworkspace/workbench/lib/changeset-reveals';
import { agentRowName } from '@liveworkspace/workbench/lib/agent-presence-rows';

type Person = { id: string; name: string; color: string };
type Marks = { by: Person; tabId: string; items: { id: string; kind: RevealKind }[] };

// Cards belong to the project, not a tab: their marks sit under this one key, read by every board.
export const CARD_MARKS_TAB = 'cards';
export const CARD_MARK_PREFIX = 'card:';
export const cellMarkPrefix = (sheetId: string): string => `cell:${sheetId}:`;
export const cellMarkId = (rowId: string, colId: string): string => `${rowId}|${colId}`;

// Who a write is marked under: an agent's by the agent's own name and key ("Webber's Agent", as its presence row is,
// docs/specs/024-agents/agent-presence.md "Attribution"), so it never merges into the person's own marks.
function writerOf(by: Person, agent: boolean | undefined): Person {
  return agent ? { ...by, id: `agent:${by.id}`, name: agentRowName(by.name) } : by;
}

export function cardWriteMarks(op: ItemsRoomOp, selfId: string | undefined): Marks | null {
  if (!op.by || (op.by.id === selfId && !op.agent) || op.upserts.length === 0) return null;
  return {
    by: writerOf(op.by, op.agent),
    tabId: CARD_MARKS_TAB,
    items: op.upserts.map((i) => ({ id: `${CARD_MARK_PREFIX}${i.id}`, kind: 'changed' })),
  };
}

export function cellWriteMarks(op: SheetsRoomOp, selfId: string | undefined): Marks | null {
  if (!op.by || (op.by.id === selfId && !op.agent) || !op.applied) return null;
  const cells =
    op.applied.kind === 'cells'
      ? op.applied.cells
      : op.applied.kind === 'layout'
        ? op.applied.cells
        : undefined;
  if (!cells?.length) return null;
  const prefix = cellMarkPrefix(op.sheetId);
  return {
    by: writerOf(op.by, op.agent),
    tabId: op.tabId,
    items: cells.map((c) => ({ id: `${prefix}${cellMarkId(c.r, c.c)}`, kind: 'changed' })),
  };
}
