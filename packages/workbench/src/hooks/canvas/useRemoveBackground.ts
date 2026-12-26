'use client';

// Remove Background and Restore Original (liveworkspace/docs/specs/011-workbench/remove-background.md), every editor's
// one copy: read the picture with the reader's own access, cut it out in a worker, put the cut-out in the gallery
// (embedded in an Offline item), then swap it in as one undoable picture change that remembers the original. Restore
// Original swaps back.
//
// Each editor binds only its own parts ("What each editor binds"): its elements and its picture commit, its gallery
// read and upload, and its telemetry. Offered where the picker opens (an Editor, outside an embed; a locked image too,
// since a lock holds its place, not its picture): the caller passes `allowed`, and without it neither handler exists.
import { useMemo } from 'react';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { debugLog } from '../../lib/debug-log';
import { useLatest } from '../ui/useLatest';
import {
  CUTOUT_FAILURE_SENTENCE,
  PICTURE_CHANGED_SENTENCE,
  removeBackgroundRun,
  setRemoveBackgroundRun,
  updateRunning,
} from '../../lib/remove-background/remove-background-store';
import { DEFAULT_ESTIMATE_MS } from '../../lib/remove-background/progress';

/** How long "One background at a time" shows on the running bar. */
export const BUSY_NOTICE_MS = 4000;

/** What Remove Background reads of an element: any product's image element has these. */
type PictureFields = {
  id: string;
  type: string;
  imageId?: string | null;
  originalImageId?: string;
  alt?: string;
};

/** A cut-out the gallery took: its id and, when known, its size. */
export type UploadedCutout = { id: string; width?: number; height?: number };

/** The two telemetry names, each `Element · Changed · <name>`. */
export type RemoveBackgroundEvent = 'ImageBackgroundRemoved' | 'ImageOriginalRestored';

export type RemoveBackgroundDeps<E extends { id: string; type: string }> = {
  allowed: boolean;
  elements: () => readonly E[];
  /** One undoable picture change over the active tab's elements. */
  commitPicture: (mapElements: (els: E[]) => E[]) => void;
  /** A gallery picture's bytes, read with the reader's own access; null on a refusal. (A `data:` id is read here.) */
  readPicture: (imageId: string) => Promise<Blob | null>;
  /** Puts the cut-out in the gallery, or embeds it in an Offline item. Throws on a refusal. */
  uploadCutout: (file: File) => Promise<UploadedCutout>;
  /** A refused upload's own sentence (a full gallery), or null for the general one. */
  uploadErrorMessage?: (e: unknown) => string | null;
  track: (event: RemoveBackgroundEvent) => void;
};

type CutoutModule = typeof import('../../lib/remove-background/run-cutout');
const loadCutout = (): Promise<CutoutModule> => import('../../lib/remove-background/run-cutout');

// Every element reads as PictureFields: its picture fields are optional, so a non-image has none.
const pictureOf = (els: readonly PictureFields[], id: string) => {
  const el = els.find((e) => e.id === id);
  return el?.type === 'image' && typeof el.imageId === 'string' && el.imageId ? el : null;
};

// A picture file's extension ending a name: an alt text that is still the uploaded file's name.
const PICTURE_EXTENSION = /\.(?:png|jpe?g|gif|webp|avif|svg|bmp|tiff?|heic|heif)$/i;

/** The cut-out's gallery name: the original's alt text without a file extension, else "Picture", with
 *  " (no background)". */
export function cutoutName(alt: string | undefined): string {
  const base =
    cutText(
      (alt ?? '')
        .trim()
        .replace(PICTURE_EXTENSION, '')
        .replace(/[\\/:*?"<>|]+/g, ' ')
        .trim(),
      80,
    ) || 'Picture';
  return `${base} (no background).png`;
}

async function readPicture(
  deps: Pick<RemoveBackgroundDeps<never>, 'readPicture'>,
  imageId: string,
): Promise<Blob | null> {
  try {
    if (imageId.startsWith('data:')) return await (await fetch(imageId)).blob();
    return await deps.readPicture(imageId);
  } catch {
    return null;
  }
}

const ended = (elementId: string, message: string) =>
  setRemoveBackgroundRun({ kind: 'ended', elementId, message });

/** One Remove Background, start to end. Exported for tests; the editor calls it through the hook. */
export async function removeBackgroundOf<E extends { id: string; type: string }>(
  elementId: string,
  deps: RemoveBackgroundDeps<E>,
  load: () => Promise<CutoutModule> = loadCutout,
): Promise<void> {
  const el = pictureOf(deps.elements(), elementId);
  if (!deps.allowed || !el || el.originalImageId) return;
  const current = removeBackgroundRun();
  if (current?.kind === 'running') {
    if (current.elementId === elementId) return;
    updateRunning(current.elementId, { busyNotice: true });
    setTimeout(() => updateRunning(current.elementId, { busyNotice: false }), BUSY_NOTICE_MS);
    return;
  }
  const source = el.imageId!;
  const controller = new AbortController();
  const cancelled = () => controller.signal.aborted;
  setRemoveBackgroundRun({
    kind: 'running',
    elementId,
    stage: 'preparing',
    estimateMs: DEFAULT_ESTIMATE_MS,
    cancel: () => controller.abort(new DOMException('Cancelled', 'AbortError')),
  });
  const picture = await readPicture(deps, source);
  if (cancelled()) return;
  if (!picture) return ended(elementId, CUTOUT_FAILURE_SENTENCE.read);
  let cutout;
  let mod: CutoutModule;
  try {
    mod = await load();
    if (cancelled()) return;
    updateRunning(elementId, { estimateMs: mod.readEstimateMs() });
    cutout = await mod.runCutout(picture, {
      signal: controller.signal,
      onProgress: (p) =>
        updateRunning(elementId, {
          ...p,
          ...(p.stage === 'finding' ? { findingSince: Date.now() } : {}),
        }),
    });
  } catch (e) {
    if (cancelled()) return;
    const reason =
      typeof e === 'object' && e !== null && 'reason' in e
        ? (e as { reason: keyof typeof CUTOUT_FAILURE_SENTENCE }).reason
        : 'model';
    debugLog(`[remove-background] failed: ${reason}`);
    return ended(elementId, CUTOUT_FAILURE_SENTENCE[reason] ?? CUTOUT_FAILURE_SENTENCE.model);
  }
  debugLog(`[remove-background] cut out by ${cutout.how}, ${cutout.width}x${cutout.height}`);
  updateRunning(elementId, { stage: 'saving' });
  const file = new File([cutout.png], cutoutName(el.alt), { type: 'image/png' });
  let uploaded: UploadedCutout;
  try {
    uploaded = await deps.uploadCutout(file);
  } catch (e) {
    if (cancelled()) return;
    return ended(elementId, deps.uploadErrorMessage?.(e) ?? CUTOUT_FAILURE_SENTENCE.model);
  }
  if (cancelled()) return;
  // The element must still show the picture that was cut out: another person's change, a delete or an undo since
  // leaves it as it is (the cut-out stays in the gallery).
  const now = pictureOf(deps.elements(), elementId);
  if (!now || now.imageId !== source || now.originalImageId) {
    debugLog('[remove-background] picture changed; cut-out not placed');
    return ended(elementId, PICTURE_CHANGED_SENTENCE);
  }
  deps.commitPicture((els) =>
    els.map((e) => {
      const p = e as unknown as PictureFields;
      if (e.id !== elementId || p.type !== 'image' || p.imageId !== source || p.originalImageId)
        return e;
      return {
        ...e,
        imageId: uploaded.id,
        originalImageId: source,
        naturalWidth: uploaded.width ?? cutout.width,
        naturalHeight: uploaded.height ?? cutout.height,
      };
    }),
  );
  deps.track('ImageBackgroundRemoved');
  setRemoveBackgroundRun(null);
}

/** Restore Original: the picture the cut-out was made from, back on the element. */
export function restoreOriginalOf<E extends { id: string; type: string }>(
  elementId: string,
  deps: RemoveBackgroundDeps<E>,
): void {
  if (!deps.allowed) return;
  const el = pictureOf(deps.elements(), elementId);
  if (!el?.originalImageId) return;
  deps.commitPicture((els) =>
    els.map((e) => {
      const p = e as unknown as PictureFields;
      if (e.id !== elementId || p.type !== 'image' || !p.originalImageId) return e;
      const { originalImageId, ...rest } = p;
      return { ...rest, imageId: originalImageId } as unknown as typeof e;
    }),
  );
  deps.track('ImageOriginalRestored');
}

export function useRemoveBackground<E extends { id: string; type: string }>(
  deps: RemoveBackgroundDeps<E>,
): {
  removeBackground?: (elementId: string) => void;
  restoreOriginal?: (elementId: string) => void;
} {
  // Read at their newest when pressed, so the handlers keep one identity while the elements change.
  const latest = useLatest(deps);
  const { allowed } = deps;
  return useMemo(
    () =>
      allowed
        ? {
            removeBackground: (id: string) => void removeBackgroundOf(id, latest.current),
            restoreOriginal: (id: string) => restoreOriginalOf(id, latest.current),
          }
        : {},
    [allowed, latest],
  );
}
