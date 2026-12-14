import { elementBounds } from '@liveworkspace/element-model/geometry';
import { type Element } from '@liveworkspace/element-model/element';
import { createListeners } from './listeners';

// The marks a change draws where it landed, in its author's colour: a person's edit over the room, or an agent's
// relayed changeset, which shows the same way (liveworkspace/docs/specs/011-workbench/peer-activity.md "A peer's edit
// shows where it lands"), one cycle of PEER_REVEAL_MS per element (`addPeer`); and the workbench's `reveal` message
// (each product's workbench-embeds.md), an outline held for CHANGESET_REVEAL_MS (`add`). A small external store: the changeset feed and the peer feed add to it, the
// canvas overlay subscribes to it, and nothing between them re-renders for a reveal.

export type RevealKind = 'added' | 'changed' | 'removed';

export type RevealBox = { x: number; y: number; width: number; height: number };

/** One element's mark. `at` is when its cycle began: a new cycle remounts the mark, so its animation starts again. */
export type RevealItem = {
  id: string;
  kind: RevealKind;
  at: number;
  // Epoch ms when this mark goes.
  until: number;
  // A removed element's old bounds, captured before the op took it away: its ghost.
  box?: RevealBox;
};

export type Reveal = {
  // An outline's id, or `peer:{presenceId}:{tabId}` for a person's or an agent's burst.
  id: string;
  source: 'agent' | 'peer';
  // A burst's author as the feed named them (a person's presence id, or `agent:`/`write:` for an agent or a relayed
  // write): whose drawn cursor names them already (peer-activity.md "One name per person").
  presenceId?: string;
  tabId: string;
  color: string;
  // The author's name, for the name tag and the off-screen chip.
  name?: string;
  // Every element marked, in order (the same as `items`' ids).
  ids: string[];
  items: RevealItem[];
  // Epoch ms when the reveal goes.
  until: number;
};

/** An outline held for a while: the workbench's `reveal` message (no longer an agent's changeset, which is a peer's). */
export type ChangesetReveal = {
  changesetId: string;
  tabId: string;
  color: string;
  ids: string[];
  // Epoch ms when the outline goes.
  until: number;
};

/** A person's edit, as the peer feed hands it over. */
export type PeerRevealInput = {
  presenceId: string;
  tabId: string;
  color: string;
  name: string;
  items: { id: string; kind: RevealKind; box?: RevealBox }[];
};

export type RevealStore = {
  add: (reveal: ChangesetReveal) => void;
  addPeer: (input: PeerRevealInput) => void;
  clear: () => void;
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => readonly Reveal[];
};

/** One cycle of a peer's mark: fade, ring and tag together (peer-activity.md "Timing"). */
export const PEER_REVEAL_MS = 1500;
/** The most elements one reveal marks (blueprint PA2): a select-all delete marks its first ones. */
export const PEER_REVEAL_MAX_ITEMS = 200;
/** The flush's stand-in for a frame where there is no requestAnimationFrame (blueprint PA1). */
const FRAME_FALLBACK_MS = 16;

const NONE: readonly Reveal[] = Object.freeze([]);

export const peerRevealId = (presenceId: string, tabId: string) => `peer:${presenceId}:${tabId}`;

// What a mark becomes when the same element is touched again within its cycle: a removal wins (the element is gone),
// an addition stays an addition (it is still new), anything else is a change.
export function mergeRevealKind(was: RevealKind, now: RevealKind): RevealKind {
  if (now === 'removed') return 'removed';
  if (was === 'added') return 'added';
  return now;
}

export function createRevealStore(now: () => number = Date.now): RevealStore {
  let reveals: readonly Reveal[] = NONE;
  const listeners = createListeners();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let timerAt = Infinity;
  // Peer edits waiting for the next frame, in arrival order: a burst of ops in one frame is one update.
  let pending: PeerRevealInput[] = [];
  let frame: { cancel: () => void } | null = null;

  const set = (next: readonly Reveal[]) => {
    reveals = next.length === 0 ? NONE : next;
    listeners.notify();
  };

  // One timer for the store, at the earliest end of a mark or a reveal.
  const arm = () => {
    let soonest = Infinity;
    for (const r of reveals) {
      soonest = Math.min(soonest, r.until);
      for (const i of r.items) soonest = Math.min(soonest, i.until);
    }
    if (soonest === Infinity || soonest >= timerAt) return;
    if (timer !== null) clearTimeout(timer);
    timerAt = soonest;
    timer = setTimeout(prune, Math.max(0, soonest - now()));
  };

  // Drops spent marks and spent reveals, then waits for the next one to go.
  function prune() {
    timer = null;
    timerAt = Infinity;
    const t = now();
    let changed = false;
    const next: Reveal[] = [];
    for (const r of reveals) {
      if (r.until <= t) {
        changed = true;
        continue;
      }
      const items = r.items.filter((i) => i.until > t);
      if (items.length === r.items.length) next.push(r);
      else {
        changed = true;
        next.push({ ...r, items, ids: items.map((i) => i.id) });
      }
    }
    if (changed) set(next);
    arm();
  }

  const flush = () => {
    frame = null;
    if (pending.length === 0) return;
    const batch = pending;
    pending = [];
    const t = now();
    const byId = new Map(reveals.map((r) => [r.id, r] as const));
    const order = reveals.map((r) => r.id);
    for (const input of batch) {
      const id = peerRevealId(input.presenceId, input.tabId);
      const existing = byId.get(id);
      const items = new Map<string, RevealItem>(
        existing ? existing.items.filter((i) => i.until > t).map((i) => [i.id, i] as const) : [],
      );
      for (const incoming of input.items) {
        const was = items.get(incoming.id);
        // Still within its cycle: the mark carries on (a burst never restarts it); only its kind may move on.
        if (was) {
          const kind = mergeRevealKind(was.kind, incoming.kind);
          const box = was.box ?? incoming.box;
          if (kind !== was.kind || box !== was.box) items.set(incoming.id, { ...was, kind, box });
          continue;
        }
        if (items.size >= PEER_REVEAL_MAX_ITEMS) continue;
        items.set(incoming.id, {
          id: incoming.id,
          kind: incoming.kind,
          at: t,
          until: t + PEER_REVEAL_MS,
          ...(incoming.box ? { box: incoming.box } : {}),
        });
      }
      const list = [...items.values()];
      if (!existing) order.push(id);
      byId.set(id, {
        id,
        source: 'peer',
        presenceId: input.presenceId,
        tabId: input.tabId,
        color: input.color,
        name: input.name,
        ids: list.map((i) => i.id),
        items: list,
        until: list.reduce((m, i) => Math.max(m, i.until), 0),
      });
    }
    set(order.map((id) => byId.get(id)!).filter((r) => r.items.length > 0));
    arm();
  };

  const schedule = () => {
    if (frame) return;
    if (typeof requestAnimationFrame === 'function') {
      const handle = requestAnimationFrame(flush);
      frame = { cancel: () => cancelAnimationFrame(handle) };
    } else {
      const handle = setTimeout(flush, FRAME_FALLBACK_MS);
      frame = { cancel: () => clearTimeout(handle) };
    }
  };

  return {
    add(reveal) {
      const t = now();
      set([
        ...reveals.filter((r) => r.id !== reveal.changesetId),
        {
          id: reveal.changesetId,
          source: 'agent',
          tabId: reveal.tabId,
          color: reveal.color,
          ids: [...reveal.ids],
          items: reveal.ids.map((id) => ({ id, kind: 'changed', at: t, until: reveal.until })),
          until: reveal.until,
        },
      ]);
      arm();
    },
    addPeer(input) {
      if (input.items.length === 0) return;
      pending.push(input);
      schedule();
    },
    clear() {
      if (timer !== null) clearTimeout(timer);
      timer = null;
      timerAt = Infinity;
      frame?.cancel();
      frame = null;
      pending = [];
      if (reveals !== NONE) set(NONE);
    },
    subscribe: listeners.subscribe,
    getSnapshot: () => reveals,
  };
}

// The box around every named element still on the tab, for the toast's Show; null when none is.
export function boundsOfElements(
  elements: Element[],
  ids: readonly string[],
): { x: number; y: number; w: number; h: number } | null {
  const wanted = new Set(ids);
  let box: { x0: number; y0: number; x1: number; y1: number } | null = null;
  for (const el of elements) {
    if (!wanted.has(el.id)) continue;
    const r = elementBounds(el, elements);
    box = box
      ? {
          x0: Math.min(box.x0, r.x),
          y0: Math.min(box.y0, r.y),
          x1: Math.max(box.x1, r.x + r.width),
          y1: Math.max(box.y1, r.y + r.height),
        }
      : { x0: r.x, y0: r.y, x1: r.x + r.width, y1: r.y + r.height };
  }
  return box ? { x: box.x0, y: box.y0, w: box.x1 - box.x0, h: box.y1 - box.y0 } : null;
}
