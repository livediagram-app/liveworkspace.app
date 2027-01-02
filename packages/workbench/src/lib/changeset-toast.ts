import { agentRowName } from './agent-presence-rows';
import { changesetAuthorName, type CatchUpToast } from './changeset-unseen';

// The toast one person's (or one agent's) burst of changesets raises (each product's
// docs/specs/024-agents/blueprints/agent-changesets.md "The editor", "Presentation and UX"). Pure: the hook
// (hooks/collab/useChangesetFeed) owns the clock and the toast stack.

// `key`: the token's agentKey for an agent, else the changeset id: one toast per token at a time.
export type ChangesetToast = CatchUpToast;

/** The fields of a relayed changeset (each product's `ChangesetRoomOp`) its toast is made from. */
export type ChangesetToastOp = {
  tabId: string;
  id: string;
  author: { name: string };
  agentKey?: string;
  summary?: string;
  counts: { added: number; changed: number; removed: number };
  elementOps?: readonly (
    | { kind: 'remove'; id: string }
    | { kind: 'reorder' }
    | { kind: 'add' | 'update'; element: { id: string } }
  )[];
  // The list an oversize relay carries in place of its element ops.
  touched?: string[];
};

// Who a changeset is from: an agent's (written through a token) by the agent's own name, "Webber's Agent", as its
// presence row is (docs/specs/024-agents/agent-presence.md "Attribution"); an Undo made in an editor by the person.
export const authorNameOf = (op: Pick<ChangesetToastOp, 'author' | 'agentKey'>): string =>
  changesetAuthorName(op, agentRowName);

/** `windowMs`: how long after one changeset the next of the same token joins its toast (each api-schema's
 *  CHANGESET_TOAST_COALESCE_MS). */
export function coalesceChangesetToast(
  toasts: ReadonlyMap<string, ChangesetToast>,
  op: ChangesetToastOp,
  now: number,
  windowMs: number,
): ChangesetToast {
  const key = op.agentKey ?? op.id;
  const count = op.counts.added + op.counts.changed + op.counts.removed;
  const summary = op.summary ?? null;
  const touched = touchedIdsOf(op);
  const open = toasts.get(key);
  if (open && now - open.lastAt <= windowMs) {
    return {
      ...open,
      changesetIds: [...open.changesetIds, op.id],
      count: open.count + count,
      summary,
      lastAt: now,
      tabId: op.tabId,
      touched: [...new Set([...open.touched, ...touched])],
    };
  }
  return {
    key,
    changesetIds: [op.id],
    count,
    name: authorNameOf(op),
    summary,
    lastAt: now,
    tabId: op.tabId,
    touched,
  };
}

// "Webber changed 3 elements: add payment service". Adds and removals count as changed.
export function changesetToastCopy(toast: ChangesetToast): string {
  const elements = `${toast.count} element${toast.count === 1 ? '' : 's'}`;
  return `${toast.name} changed ${elements}${toast.summary ? `: ${toast.summary}` : ''}`;
}

export function undoneCopy(name: string, kept: number): string {
  if (kept === 0) return `Undid ${name}'s change`;
  return `Undid ${name}'s change, ${kept} kept because ${kept === 1 ? 'it' : 'they'} changed since`;
}

// Every element a changeset touched: its element ops' ids, or the list an oversize relay carries.
export function touchedIdsOf(op: ChangesetToastOp): string[] {
  if (!op.elementOps) return op.touched ?? [];
  const ids = new Set<string>();
  for (const elOp of op.elementOps) {
    if (elOp.kind === 'remove') ids.add(elOp.id);
    else if (elOp.kind !== 'reorder') ids.add(elOp.element.id);
  }
  return [...ids];
}
