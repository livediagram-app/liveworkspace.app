// Identity-stable per-element props for the element layer (docs/specs/008-canvas/canvas-performance.md):
// an element view re-renders only for its own changes, so what the layer builds per element must keep
// its identity across editor renders.

// One object per id, built on first ask and handed back after. The builder closes over stable
// handlers (useStableHandlers), so an entry never goes stale; a new cache is made only when the
// handlers' presence changes.
export function idBound<T>(make: (id: string) => T): (id: string) => T {
  const cache = new Map<string, T>();
  return (id) => {
    let hit = cache.get(id);
    if (hit === undefined) {
      hit = make(id);
      cache.set(id, hit);
    }
    return hit;
  };
}
