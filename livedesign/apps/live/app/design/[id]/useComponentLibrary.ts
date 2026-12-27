// The open design's component library (docs/specs/009-elements/components.md "The library" and "Sharing,
// collaboration and storage"): loaded once the design is, kept current by the worker's `component` ops, published to
// the export registry, and saved a short while after each change as a patch of the elements that changed, so two
// people changing different elements of one main both keep their change. A save that does not go through is kept and
// tried again.
import { useSaveOnLeave } from '@liveworkspace/workbench/hooks/ui/useSaveOnLeave';
import { isPageGoing } from '@liveworkspace/workbench/lib/page-leave';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  applyComponentPatch,
  COMPONENT_SAVE_DEBOUNCE_MS,
  componentRefIds,
  diffComponent,
  libraryLookup,
  libraryOf,
  type ComponentLookup,
  type DesignComponent,
  type Element,
} from '@livedesign/design';
import type { ComponentRoomOp } from '@livedesign/api-schema';
import { apiLoadComponents, apiPatchComponent, apiPutComponent } from '@/lib/api/components';
import { ApiError } from '@/lib/api/core';
import { setComponentRegistry } from '@/lib/component-registry';
import { useAssignRef, useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';

export type ComponentLibraryState = {
  /** The design's mains by id, archived ones included. */
  library: ReadonlyMap<string, DesignComponent>;
  lookup: ComponentLookup;
  /** Whether the first load has answered (until then an instance draws as loading, not missing). */
  loaded: boolean;
  /** A main made here: shown at once, then stored. */
  addComponent: (component: DesignComponent) => Promise<void>;
  /** A main changed here (renamed, archived, edited in a session): shown at once, saved after a pause. */
  changeComponent: (next: DesignComponent) => void;
  /** Mains another clipboard or design brought along: each one the library lacks is added. */
  addMissing: (components: readonly DesignComponent[]) => void;
  /** The worker's announcement of a stored main. */
  receiveComponent: (op: ComponentRoomOp) => void;
};

/** Notes a stored version of a main; false when one as new or newer was seen already. */
export function noteStored(stamps: Map<string, number>, c: DesignComponent): boolean {
  const seen = stamps.get(c.id);
  if (seen !== undefined && c.updatedAt <= seen) return false;
  stamps.set(c.id, c.updatedAt);
  return true;
}

// How long a save that did not go through waits before it is tried again.
export const COMPONENT_SAVE_RETRY_MS = 10_000;

/** A main as the worker holds it and as it stands here; `make` when the worker does not hold it yet. */
type Unsaved = { base: DesignComponent; latest: DesignComponent; make?: boolean };
type Pending = Unsaved & {
  timer: ReturnType<typeof setTimeout>;
  // Its pause ran out while an earlier save of the main was on its way: saved as soon as that one settles.
  due?: boolean;
  // A save of it failed and was said: not said again until one goes through.
  failed?: boolean;
};

/** Whether the worker said no to a save, so sending it again would only be refused again. */
function refused(err: unknown): boolean {
  if (!(err instanceof ApiError)) return false;
  return err.status >= 400 && err.status < 500 && ![401, 408, 429].includes(err.status);
}

/** What is not saved yet, on top of the main as the worker now holds it, element by element. */
function rebased(unsaved: Unsaved, stored: DesignComponent): Unsaved {
  const mine = diffComponent(unsaved.base, unsaved.latest);
  return {
    base: stored,
    latest: mine ? applyComponentPatch(stored, mine, unsaved.latest.updatedAt) : stored,
  };
}

export function useComponentLibrary(opts: {
  hydrated: boolean;
  designId: string | null;
  ownerId: string;
  shareCode: string | null;
  // The active tab's elements: an instance naming a main the library lacks sends for the library again.
  elements: readonly Element[];
  // A save did not go through: `willRetry` while it is kept and tried again, false when the worker refused it.
  onSaveError: (willRetry: boolean) => void;
}): ComponentLibraryState {
  const { hydrated, designId, ownerId, shareCode, elements, onSaveError } = opts;
  const [library, setLibrary] = useState<ReadonlyMap<string, DesignComponent>>(() => new Map());
  const [loaded, setLoaded] = useState(false);
  const [loadCount, setLoadCount] = useState(0);
  const pending = useRef(new Map<string, Pending>());
  // The save of each main on its way, one at a time.
  const sending = useRef(new Map<string, Unsaved & { failed?: boolean }>());
  const closed = useRef(false);
  // `save`, for the retry `send` sets up before it exists.
  const saveRef = useRef<(id: string) => void>(() => {});
  // The newest stored version seen of each main (the worker's `updatedAt`, which only grows): two writes' ops can
  // arrive out of order, and the older one is dropped.
  const stamps = useRef(new Map<string, number>());

  const libraryRef = useLatest(library);
  const ctx = useLatest({ designId, ownerId, shareCode, onSaveError });

  useEffect(() => {
    if (!hydrated || !designId) return;
    let live = true;
    apiLoadComponents(ownerId, designId, shareCode)
      .then((list) => {
        if (!live) return;
        // A main changed here and not saved yet keeps its local copy.
        for (const c of list) noteStored(stamps.current, c);
        const next = libraryOf(list);
        for (const [id, p] of sending.current) next.set(id, p.latest);
        for (const [id, p] of pending.current) next.set(id, p.latest);
        setLibrary(next);
        setLoaded(true);
      })
      .catch((err: unknown) => {
        console.warn('[components] load failed', err);
        if (live) setLoaded(true);
      });
    return () => {
      live = false;
    };
  }, [hydrated, designId, ownerId, shareCode, loadCount]);

  // An instance naming a main the library lacks (a peer made it, or a tab came in from another design) sends for the
  // library again, at most once per id this session.
  const asked = useRef(new Set<string>());
  useEffect(() => {
    if (!loaded) return;
    const unknown = componentRefIds(elements as Element[]).filter(
      (id) => !library.has(id) && !asked.current.has(id),
    );
    if (unknown.length === 0) return;
    for (const id of unknown) asked.current.add(id);
    setLoadCount((n) => n + 1);
  }, [elements, library, loaded]);

  useEffect(() => {
    setComponentRegistry(library);
  }, [library]);
  useEffect(() => () => setComponentRegistry(null), []);

  const send = useCallback(
    (id: string, unsaved: Unsaved & { failed?: boolean }) => {
      const { designId: did, ownerId: oid, shareCode: code } = ctx.current;
      const patch = unsaved.make ? null : diffComponent(unsaved.base, unsaved.latest);
      if (!did || (!unsaved.make && !patch)) return Promise.resolve();
      const { latest } = unsaved;
      sending.current.set(id, unsaved);
      return (
        patch
          ? apiPatchComponent(oid, did, id, patch, code, latest)
          : apiPutComponent(oid, did, latest, code)
      )
        .then((stored) => {
          sending.current.delete(id);
          noteStored(stamps.current, stored);
        })
        .catch((err: unknown) => {
          console.warn(`[components] ${unsaved.make ? 'make' : 'save'} failed`, err);
          // As a peer's change meanwhile left it (receiveComponent).
          const mine = sending.current.get(id) ?? unsaved;
          sending.current.delete(id);
          // A main gone from the library (or out of this link's reach): read the library again.
          if (!unsaved.make && err instanceof ApiError && err.status === 404) {
            setLoadCount((n) => n + 1);
            return;
          }
          if (refused(err)) {
            ctx.current.onSaveError(false);
            return;
          }
          if (closed.current) return;
          // Kept, with whatever changed since on top, and tried again: dropped here, it stayed on this screen alone
          // and was gone at the next load, since only later changes were sent.
          if (!unsaved.failed) ctx.current.onSaveError(true);
          const later = pending.current.get(id);
          pending.current.set(id, {
            ...mine,
            latest: later?.latest ?? mine.latest,
            failed: true,
            timer:
              later && !later.due
                ? later.timer
                : setTimeout(() => saveRef.current(id), COMPONENT_SAVE_RETRY_MS),
          });
        })
        .then(() => {
          if (pending.current.get(id)?.due) saveRef.current(id);
        });
    },
    [ctx],
  );

  const save = useCallback(
    (id: string) => {
      const p = pending.current.get(id);
      if (!p) return;
      if (sending.current.has(id) && !closed.current && !isPageGoing()) {
        p.due = true;
        return;
      }
      pending.current.delete(id);
      void send(id, p);
    },
    [send],
  );
  useAssignRef(saveRef, save);

  // Anything still waiting saves when the editor goes.
  useEffect(() => {
    closed.current = false;
    const waiting = pending.current;
    return () => {
      closed.current = true;
      for (const [id, p] of waiting) {
        clearTimeout(p.timer);
        save(id);
      }
    };
  }, [save]);

  // So does it when the page goes, or is hidden, where no timer may run again.
  useSaveOnLeave(() => {
    for (const [id, p] of [...pending.current]) {
      clearTimeout(p.timer);
      save(id);
    }
  });

  const changeComponent = useCallback(
    (next: DesignComponent) => {
      const was = pending.current.get(next.id);
      const base = was?.base ?? libraryRef.current.get(next.id) ?? next;
      if (was) clearTimeout(was.timer);
      const timer = setTimeout(() => save(next.id), COMPONENT_SAVE_DEBOUNCE_MS);
      pending.current.set(next.id, {
        base,
        latest: next,
        timer,
        ...(was?.make ? { make: true } : {}),
        ...(was?.failed ? { failed: true } : {}),
      });
      setLibrary((prev) => new Map(prev).set(next.id, next));
    },
    [save, libraryRef],
  );

  const addComponent = useCallback(
    (component: DesignComponent) => {
      setLibrary((prev) => new Map(prev).set(component.id, component));
      return send(component.id, { base: component, latest: component, make: true });
    },
    [send],
  );

  const addMissing = useCallback(
    (components: readonly DesignComponent[]) => {
      for (const c of components) if (!libraryRef.current.has(c.id)) void addComponent(c);
    },
    [addComponent, libraryRef],
  );

  const receiveComponent = useCallback((op: ComponentRoomOp) => {
    const stored = op.component;
    if (!noteStored(stamps.current, stored)) return;
    let shown = stored;
    // A change here not saved yet, on its way or waiting, goes on top of the stored main.
    const s = sending.current.get(stored.id);
    if (s) {
      const next = rebased(s, stored);
      sending.current.set(stored.id, { ...next, ...(s.failed ? { failed: true } : {}) });
      shown = next.latest;
    }
    const p = pending.current.get(stored.id);
    if (p) {
      const next = rebased(p, shown);
      pending.current.set(stored.id, {
        ...next,
        timer: p.timer,
        ...(p.due ? { due: true } : {}),
        ...(p.failed ? { failed: true } : {}),
      });
      shown = next.latest;
    }
    setLibrary((prev) => new Map(prev).set(stored.id, shown));
  }, []);

  const lookup = useMemo(() => libraryLookup(library), [library]);
  return { library, lookup, loaded, addComponent, changeComponent, addMissing, receiveComponent };
}
