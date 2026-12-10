// A Bring Focus invitation as sent (docs/specs/012-collaboration/bring-focus.md "Wire"): checked where the room relays
// it and where a screen offers it, so a malformed one reaches nobody and never moves anyone's view to nowhere. O(1).

const TAB_ID_MAX = 128;
/** A card (`card:<id>`) or a cell (`cell:<sheetId>:<A1>`): far past any real one. */
const TARGET_MAX = 300;

export type FocusHereOp = {
  kind: 'focus-here';
  tabId: string;
  at: { x: number; y: number };
  zoom: number;
  target?: string;
};

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** The op's own fields, or null. A `target` that does not check is left out: the receiver centres `at`. */
export function parseFocusHere(op: unknown): FocusHereOp | null {
  const o = op as Partial<Record<keyof FocusHereOp, unknown>> | null;
  if (!o || typeof o !== 'object' || o.kind !== 'focus-here') return null;
  if (typeof o.tabId !== 'string' || o.tabId.length === 0 || o.tabId.length > TAB_ID_MAX)
    return null;
  const at = o.at as { x?: unknown; y?: unknown } | null | undefined;
  if (!at || typeof at !== 'object' || !isNum(at.x) || !isNum(at.y)) return null;
  if (!isNum(o.zoom) || o.zoom <= 0) return null;
  const target =
    typeof o.target === 'string' && o.target.length > 0 && o.target.length <= TARGET_MAX
      ? o.target
      : undefined;
  return {
    kind: 'focus-here',
    tabId: o.tabId,
    at: { x: at.x, y: at.y },
    zoom: o.zoom,
    ...(target ? { target } : {}),
  };
}
