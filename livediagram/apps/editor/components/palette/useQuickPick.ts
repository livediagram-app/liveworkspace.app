'use client';

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import type { Element } from '@livediagram/document';
import type { PendingDraw } from '@/lib/draw-mode';
import {
  notePick,
  QUICK_PICK_STARTERS,
  quickPickIds,
  useQuickPicks,
  useRemovedPicks,
  type QuickPickMode,
} from '@/lib/quick-pick';
import { tileActive } from './PaletteTileGrid';
import type { PaletteTileDef } from './palette-tile-defs';
import { tileForDrag, tileForPending } from './quick-pick-use';

// Quick Pick's state (docs/specs/007-editor/toolbar-layout.md "Quick Pick", Work Tracker 1923): the five tiles it
// shows, and the use it counts. A use is a tile pressed (`noteTile`, from any surface, through its tileHandler), armed
// by its key or from Search (`pendingDraw`), or dragged out (`noteDrag`); it counts once its element lands: a new
// element on the same tab as this person's own gesture ends (the tool put down by placing it, the pointer let go with a
// pen still in hand, or the drag dropped). A press put down again, a drag let go off the canvas, or an element that
// arrives another way meanwhile (a collaborator's, an undo's, another tab's) counts for nothing.
//
// Two hooks, as the palette needs the hand before its catalogue (whose tiles report their presses to it) and the
// catalogue's tiles before the slots: `useQuickPickHand` first, then `useQuickPick` with it.

// How long a press or a drag's end keeps its tile in hand with nothing armed: the element lands in the same turn, so
// this only has to outlast a render.
const SETTLE_MS = 100;

type Hand = {
  // The tile in hand, and whether a drag carries it.
  held: PaletteTileDef | null;
  dragging: boolean;
  // The drag was dropped: what lands now is its.
  dropped: boolean;
  // When a pointer was last let go: a stroke lands in that turn, its pen still armed.
  released: number;
  // What is armed, as last rendered.
  armed: PendingDraw | null | undefined;
  // The tiles a drag is read against, as last rendered.
  tiles: readonly PaletteTileDef[];
};

/** What the palette is using, before it lands. Stable across renders. */
export function useQuickPickHand() {
  const ref = useRef<Hand>({
    held: null,
    dragging: false,
    dropped: false,
    released: -Infinity,
    armed: null,
    tiles: [],
  });
  return useState(() => ({
    ref,
    /** A tile was pressed to place it. */
    noteTile: (def: PaletteTileDef) => {
      const hand = ref.current;
      hand.held = def;
      // A press that neither armed nor placed anything (its element refused) leaves nothing in hand.
      window.setTimeout(() => {
        if (!hand.armed && !hand.dragging) hand.held = null;
      }, SETTLE_MS);
    },
    /** A drag started somewhere in the palette: the tile it carries, if it is one of the mode's. */
    noteDrag: (e: DragEvent) => {
      const hand = ref.current;
      const def = tileForDrag(hand.tiles, e.dataTransfer);
      if (!def) return;
      hand.held = def;
      hand.dragging = true;
      hand.dropped = false;
    },
    /** Something was dropped, or a pointer let go, anywhere on the page. */
    noteDrop: () => {
      if (ref.current.dragging) ref.current.dropped = true;
    },
    noteRelease: () => {
      ref.current.released = Date.now();
    },
    /**
     * A render's news: what is armed, the tiles it can hold, and whether an element landed. Returns the tile whose use
     * just landed, if any.
     */
    observe: ({
      tiles,
      pendingDraw,
      rose,
    }: {
      // The mode's tiles, or none where there is no Quick Pick.
      tiles: readonly PaletteTileDef[];
      pendingDraw: PendingDraw | null | undefined;
      rose: boolean;
    }): PaletteTileDef | null => {
      const hand = ref.current;
      const wasArmed = !!hand.armed;
      const byHand = hand.dragging
        ? hand.dropped
        : !wasArmed || !pendingDraw || Date.now() - hand.released <= SETTLE_MS;
      hand.armed = pendingDraw;
      hand.tiles = tiles;
      if (tiles.length === 0) {
        hand.held = null;
        return null;
      }
      // Armed without a press on a tile (its key, Search's list): the tile that lights for it.
      if (pendingDraw && !(hand.held && tileActive(hand.held, pendingDraw))) {
        hand.held = tileForPending(tiles, pendingDraw) ?? hand.held;
      }
      // Only a tile this mode's palette offers is kept (a Search hit can be another mode's).
      const held = hand.held;
      const used = rose && byHand && held && tiles.some((t) => t.id === held.id) ? held : null;
      // Put down, or placed and done: nothing is in hand. A pen that stays armed keeps it for its next stroke.
      if (!pendingDraw && !hand.dragging) hand.held = null;
      return used;
    },
    /** The drag ended, dropped or not: once its drop has landed, nothing is in hand. */
    endDrag: () => {
      const hand = ref.current;
      if (!hand.dragging) return;
      window.setTimeout(() => {
        hand.dragging = false;
        hand.dropped = false;
        if (!hand.armed) hand.held = null;
      }, SETTLE_MS);
    },
  }))[0];
}

export type QuickPickHand = ReturnType<typeof useQuickPickHand>;

/** The slots' tiles, and the counting of a use as its element lands. */
export function useQuickPick(
  hand: QuickPickHand,
  {
    mode,
    tiles,
    pendingDraw,
    elements,
    tabId,
  }: {
    // The mode, or null where there is no Quick Pick (no category bar, an event-storming board, a Participant).
    mode: QuickPickMode | null;
    // The tiles it can hold, the mode's palette's (quickPickable).
    tiles: readonly PaletteTileDef[];
    pendingDraw: PendingDraw | null | undefined;
    // The tab's elements: more of them, one not seen before among them, is an element landing.
    elements: readonly Element[];
    // The tab they are on: another tab's elements never landed.
    tabId: string | undefined;
  },
): PaletteTileDef[] {
  const recents = useQuickPicks(mode ?? 'diagram');
  // What this person removed stays out of the slots until used again (Work Tracker 1986).
  const removed = useRemovedPicks(mode ?? 'diagram');
  const byId = useMemo(() => new Map(tiles.map((t) => [t.id, t])), [tiles]);
  const picks = useMemo(() => {
    if (!mode) return [];
    const ids = quickPickIds(
      recents,
      QUICK_PICK_STARTERS[mode],
      new Set(byId.keys()),
      new Set(removed),
    );
    return ids.map((id) => byId.get(id)!);
  }, [mode, recents, removed, byId]);

  useEffect(() => {
    window.addEventListener('drop', hand.noteDrop, true);
    window.addEventListener('pointerup', hand.noteRelease, true);
    return () => {
      window.removeEventListener('drop', hand.noteDrop, true);
      window.removeEventListener('pointerup', hand.noteRelease, true);
    };
  }, [hand]);

  // What this tab has held, so an undo bringing one back is not a new one. Read only as the count changes.
  const last = useRef<{ tabId: string | undefined; count: number; seen: Set<string> } | null>(null);
  useEffect(() => {
    let rose = false;
    if (last.current?.tabId !== tabId || !last.current) {
      last.current = { tabId, count: elements.length, seen: new Set(elements.map((el) => el.id)) };
    } else if (elements.length !== last.current.count) {
      const { seen, count } = last.current;
      rose = elements.length > count && elements.some((el) => !seen.has(el.id));
      for (const el of elements) seen.add(el.id);
      last.current.count = elements.length;
    }
    const used = hand.observe({ tiles: mode ? tiles : [], pendingDraw, rose });
    if (mode && used) notePick(mode, used.id);
  }, [hand, mode, tiles, pendingDraw, elements, tabId]);

  return picks;
}
