// The realtime room's half of "Who reads the files' text" (docs/specs/027-repositories/diagram-sources.md): a session
// that cannot edit is sent a tab's sources record without the text of its files, live and in a catch-up. Pure, so it is
// tested without a socket; the room applies it to each frame.
import { isRecord, tabWithSourcesHeldBack } from '@livediagram/document';

/** Whether a session reads the files' text: the owner's or an Editor's. One with no session yet does not. */
export function readsSources(
  session: { verifiedRole?: string | null; isOwner?: boolean } | null | undefined,
): boolean {
  return session?.isOwner === true || session?.verifiedRole === 'edit';
}

/** The op with every sources record in it held back: a whole tab's, a tab's changed fields' and a changeset's own. */
export function opWithSourcesHeldBack(op: unknown): unknown {
  if (!isRecord(op)) return op;
  switch (op.kind) {
    case 'tab':
      return heldIn(op, 'tab');
    case 'tab-meta':
      return heldIn(op, 'patch');
    case 'changeset':
      return tabWithSourcesHeldBack(heldIn(op, 'tab'));
    default:
      return op;
  }
}

function heldIn(op: Record<string, unknown>, field: 'tab' | 'patch'): Record<string, unknown> {
  const held = op[field];
  if (!isRecord(held)) return op;
  const seen = tabWithSourcesHeldBack(held, elementsOf(held));
  return seen === held ? op : { ...op, [field]: seen };
}

// A whole tab carries its elements, so its record keeps what they show.
const elementsOf = (tab: Record<string, unknown>): { id: string }[] =>
  Array.isArray(tab.elements) ? (tab.elements as unknown[]).filter(hasId) : [];

const hasId = (v: unknown): v is { id: string } => isRecord(v) && typeof v.id === 'string';
