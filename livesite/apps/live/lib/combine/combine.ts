// The boolean engine (polygon-clipping, about 10 KB), loaded on first use, never with the editor: SVG import resolves
// a nonzero fill with it (docs/specs/020-import-export/svg-import.md "Geometry"; lib/svg-import/nonzero.ts).

// The engine's four operations. Its ESM build exports them as one default object while its types declare them named,
// so both shapes are read.
type Clipping = typeof import('polygon-clipping');

let engine: Promise<Clipping> | null = null;

/** The boolean engine, loaded on first use and kept; a failed load is tried again next time. */
export function loadCombineEngine(): Promise<Clipping> {
  engine ??= import('polygon-clipping').then(
    (m) => (m as unknown as { default?: Clipping }).default ?? m,
  );
  engine.catch(() => {
    engine = null;
  });
  return engine;
}
