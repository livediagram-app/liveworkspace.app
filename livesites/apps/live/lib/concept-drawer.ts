// The Concept Graphic sections' drawer in the editor (docs/specs/030-site/section-library.md "Concept graphics"): the
// canvas export's renderer, which draws a section's graphic, loaded on demand (a page or a gallery card that shows one
// asks for it) and handed to the site renderer (setConceptDrawer), so the editor's first load carries none of it.
// Until it is in, a graphic's place is kept at its size; once it is, every view that asked draws again.
import { useEffect, useSyncExternalStore } from 'react';
import { hasConceptDrawer, setConceptDrawer } from '@livesites/design/site';
import { createLazyEngine } from '@liveworkspace/workbench/lib/lazy-engine';

const engine = createLazyEngine(() => import('@livesites/design/concept-draw'));
const listeners = new Set<() => void>();

/** Starts the drawer's load (once); every view that asked draws again when it is in. */
export function loadConceptDrawer(): Promise<void> {
  if (hasConceptDrawer()) return Promise.resolve();
  return engine.load().then((m) => {
    if (hasConceptDrawer()) return;
    setConceptDrawer(m.drawConcept);
    for (const l of listeners) l();
  });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Whether the drawer is in, loading it while `needed`: a view puts the answer in its render's inputs. */
export function useConceptDrawer(needed: boolean): boolean {
  const ready = useSyncExternalStore(subscribe, hasConceptDrawer, hasConceptDrawer);
  useEffect(() => {
    if (needed && !ready) void loadConceptDrawer();
  }, [needed, ready]);
  return ready;
}
