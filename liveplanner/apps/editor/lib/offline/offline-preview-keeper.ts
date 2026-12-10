// Keeps each Offline plan's preview in this browser's preview store (docs/specs/013-workspace/explorer-home.md
// "Previews", @liveworkspace/explorer/this-browser-previews), so every Explorer on liveplanner's address shows it: the
// editor's panel and the Explorer page, which is liveworkspace's build and can't draw a plan. Drawn after a write has
// settled (SETTLE_MS of quiet on that plan), and once per page load for each plan whose kept drawing is older than the
// plan (the offline id cache reads every record then anyway, offline-ids.ts). One drawing at a time, each on an idle
// moment, and the drawing code loads only when there is one to make, so the editor's first load never pays for it.
// A plan that left this browser drops its drawing.

import {
  dropThisBrowserPreview,
  putThisBrowserPreview,
  thisBrowserPreviewVersions,
  type ThisBrowserDrawing,
} from '@liveworkspace/explorer/this-browser-previews';

const APP = 'liveplanner';
export const SETTLE_MS = 2000;

const timers = new Map<string, ReturnType<typeof setTimeout>>();
const queue: string[] = [];
let running = false;

// Where there is no requestIdleCallback (Safari), a short wait stands in, never a 0 ms one that would run in the
// same busy stretch as the write it follows.
const idle = (run: () => void) =>
  typeof requestIdleCallback === 'function'
    ? requestIdleCallback(run, { timeout: 5000 })
    : setTimeout(run, 50);

/** One plan's drawing from its stored record now, in both appearances; null when the plan has nothing to show or is
 *  gone. The editor's Explorer panel asks through this too (`drawPreview`). */
export async function drawOfflinePreview(id: string): Promise<ThisBrowserDrawing> {
  const drawn = await drawRecord(id);
  return drawn?.drawing ?? null;
}

async function drawRecord(
  id: string,
): Promise<{ version: number; drawing: ThisBrowserDrawing } | null> {
  const [{ offlineGetRecord }, { drawOfflinePlan }, { ensureIconCatalogs }] = await Promise.all([
    import('./offline-store'),
    import('./offline-preview'),
    import('@liveworkspace/workbench/lib/icon-registry'),
  ]);
  // Icons draw their glyphs once the catalogues are in; a failed load leaves their placeholders.
  await ensureIconCatalogs().catch(() => undefined);
  const rec = await offlineGetRecord(id);
  if (!rec) return null;
  return { version: rec.savedAt, drawing: drawOfflinePlan(rec) };
}

async function keep(id: string): Promise<void> {
  const drawn = await drawRecord(id);
  if (!drawn) return;
  // Nothing to show is kept too (empty), so the plan is not drawn again until it changes.
  await putThisBrowserPreview(APP, id, {
    version: drawn.version,
    light: drawn.drawing?.light ?? '',
    dark: drawn.drawing?.dark ?? '',
  });
}

function pump(): void {
  if (running) return;
  const id = queue.shift();
  if (id === undefined) return;
  running = true;
  idle(() => {
    void keep(id)
      .catch((err: unknown) => console.warn('[offline-preview] draw failed', String(err)))
      .finally(() => {
        running = false;
        pump();
      });
  });
}

function enqueue(id: string): void {
  if (!queue.includes(id)) queue.push(id);
  pump();
}

/** A write to plan `id` landed: draw it again once it has been quiet a moment. */
export function schedulePreview(id: string): void {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.set(
    id,
    setTimeout(() => {
      timers.delete(id);
      enqueue(id);
    }, SETTLE_MS),
  );
}

/** Plan `id` left this browser: its drawing goes with it. */
export function forgetPreview(id: string): void {
  const timer = timers.get(id);
  if (timer) clearTimeout(timer);
  timers.delete(id);
  const queued = queue.indexOf(id);
  if (queued >= 0) queue.splice(queued, 1);
  void dropThisBrowserPreview(APP, id);
}

/** Every record this browser holds, once per page load: draws the ones whose kept drawing is missing or older, and
 *  drops the drawings of plans no longer here. */
export async function backfillPreviews(
  recs: readonly { id: string; savedAt: number }[],
): Promise<void> {
  const versions = await thisBrowserPreviewVersions(APP);
  const here = new Set<string>();
  for (const rec of recs) {
    here.add(rec.id);
    if ((versions.get(rec.id) ?? -1) < rec.savedAt) enqueue(rec.id);
  }
  for (const id of versions.keys()) if (!here.has(id)) void dropThisBrowserPreview(APP, id);
}

/** Test seam: forget every pending drawing. */
export function __resetPreviewKeeper(): void {
  for (const timer of timers.values()) clearTimeout(timer);
  timers.clear();
  queue.length = 0;
  running = false;
}
