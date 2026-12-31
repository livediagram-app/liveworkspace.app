'use client';

// Where Home's widgets sit, and Edit Layout (one-explorer.md "Edit layout"). One layout for Home and the
// editors' panel (Work Tracker 2057), kept by the index (`PUT /home-layout`, read back in Home's one read), so it follows
// the person to every device and app; a guest's too, as a guest is the same person in every app. This browser keeps a
// guest's only while the index can't be reached. While editing, moves change a draft only: Done saves it, Escape
// (Cancel) drops it, and Reset puts the default in the draft.

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  HOME_LAYOUT_DEFAULT,
  homeLayoutToSave,
  normaliseHomeLayout,
  type HomeLayout,
} from '@liveworkspace/index-client';
import { readStored, removeStored, writeStored } from '../../ui/storage';
import { useExplorer } from '../context';
import { useExtras } from '../extras';
import { sameLayout } from './dashboard';
import { useBrowserValue } from '../../ui/useChanged';

export const HOME_LAYOUT_KEY = 'liveworkspace:explorer-home-layout';

export type HomeLayoutState = {
  /** What Home draws: the draft while editing, else the saved layout. */
  layout: HomeLayout;
  editing: boolean;
  /** Whether the saved layout is known: until then there is nothing to arrange, as saving would write over it. */
  ready: boolean;
  start: () => void;
  /** Changes the layout by `fn`: the draft while editing; otherwise the saved layout, saved at once (a widget's
   *  Change Folder, a widget menu's row, an Undo). */
  update: (fn: (layout: HomeLayout) => HomeLayout) => void;
  /** Saves the draft; whether it changed anything. */
  done: () => boolean;
  cancel: () => void;
  reset: () => void;
  /** Whether the layout drawn is the default already (Reset has nothing to do). */
  isDefault: boolean;
};

/** The layout as the index last told it: what Home's read said, and when that read began. */
export type LayoutRead = { layout: HomeLayout | null; startedAt: number };

const readLocalRaw = () => readStored(HOME_LAYOUT_KEY);

function parseLocal(raw: string | null): HomeLayout | null {
  if (!raw) return null;
  try {
    return normaliseHomeLayout(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** `read`: the index's layout from Home's latest read, once one has answered; `failed`: that read failed. */
export function useHomeLayout(read: LayoutRead | null, failed: boolean): HomeLayoutState {
  const { client, toast } = useExplorer();
  const { signedIn } = useExtras();
  // A guest's own, from this browser: from before the index kept it, or while the index can't be reached.
  const localRaw = useBrowserValue(readLocalRaw, null);
  const local = useMemo(() => (signedIn ? null : parseLocal(localRaw)), [signedIn, localRaw]);
  // What this page saved last: shown at once, and until a read that began after the save landed says otherwise (another
  // tab, another editor). `landedAt` stays null while the save is out, and for good if it failed.
  const [mine, setMine] = useState<{ layout: HomeLayout; landedAt: number | null } | null>(null);
  // The index's layout as last read, kept while Home reads again (Which apps changed, say), so the widgets never fall
  // back to the default in between.
  const [known, setKnown] = useState<LayoutRead | null>(null);
  if (read && read !== known) setKnown(read);
  const ready = mine !== null || known !== null || (!signedIn && failed);
  const settled = useMemo(() => {
    const landed = mine?.landedAt ?? null;
    if (mine && (landed === null || !known || known.startedAt < landed)) return mine.layout;
    if (known?.layout) return normaliseHomeLayout(known.layout);
    // A guest's kept here stands until it has been sent, never once a layout was saved from here (a Reset is one).
    return (mine ? null : local) ?? HOME_LAYOUT_DEFAULT;
  }, [mine, local, known]);
  const [draft, setDraft] = useState<HomeLayout | null>(null);

  // Read when a change lands, not when it was made: an Undo's toast holds `update` long after this render. The refs
  // take a change at once too, so two in one handler build on each other.
  const settledRef = useRef(settled);
  const draftRef = useRef(draft);
  const reached = useRef(false);
  useLayoutEffect(() => {
    settledRef.current = settled;
    draftRef.current = draft;
    reached.current = known !== null;
  });
  // One save at a time, in the order they were made, so the last one is the one the index keeps.
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const newest = useRef<HomeLayout | null>(null);

  const send = useCallback(
    (next: HomeLayout) => {
      newest.current = next;
      const write = saving.current.then(() =>
        sameLayout(next, HOME_LAYOUT_DEFAULT)
          ? client.resetHomeLayout()
          : client.saveHomeLayout(next),
      );
      saving.current = write.then(
        () => {
          if (newest.current !== next) return;
          if (!signedIn) removeStored(HOME_LAYOUT_KEY);
          setMine((had) => (had?.layout === next ? { layout: next, landedAt: Date.now() } : had));
        },
        () => {
          // A guest's is kept in this browser instead (written before it was sent).
          if (signedIn) toast.error('Couldn’t save your Home layout. It is kept on this page.');
        },
      );
    },
    [client, signedIn, toast],
  );
  const persist = useCallback(
    (next: HomeLayout) => {
      if (sameLayout(next, settledRef.current)) return;
      settledRef.current = next;
      setMine({ layout: next, landedAt: null });
      if (!signedIn) writeStored(HOME_LAYOUT_KEY, JSON.stringify(homeLayoutToSave(next)));
      // A guest whose index has never answered keeps it here: sending could write over one not read yet.
      if (signedIn || reached.current) send(next);
    },
    [signedIn, send],
  );
  // A guest's from this browser goes to the index once, when it has none of theirs; the index's own wins.
  const sent = useRef(false);
  useEffect(() => {
    if (signedIn || !known || !local || sent.current) return;
    sent.current = true;
    if (known.layout) removeStored(HOME_LAYOUT_KEY);
    else if (newest.current === null) {
      setMine({ layout: local, landedAt: null });
      send(local);
    }
  }, [signedIn, known, local, send]);

  const lay = useCallback((next: HomeLayout | null) => {
    draftRef.current = next;
    setDraft(next);
  }, []);
  const start = useCallback(() => lay(settledRef.current), [lay]);
  const cancel = useCallback(() => lay(null), [lay]);
  const update = useCallback(
    (fn: (layout: HomeLayout) => HomeLayout) => {
      if (draftRef.current) lay(fn(draftRef.current));
      else persist(fn(settledRef.current));
    },
    [lay, persist],
  );
  const reset = useCallback(() => update(() => ({ ...HOME_LAYOUT_DEFAULT })), [update]);
  const done = useCallback(() => {
    const next = draftRef.current;
    lay(null);
    if (!next || sameLayout(next, settledRef.current)) return false;
    persist(next);
    return true;
  }, [lay, persist]);

  const layout = draft ?? settled;
  return {
    layout,
    editing: draft !== null,
    ready,
    start,
    update,
    done,
    cancel,
    reset,
    isDefault: sameLayout(layout, HOME_LAYOUT_DEFAULT),
  };
}
