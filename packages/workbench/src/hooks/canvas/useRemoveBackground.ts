'use client';

// Remove Background and Restore Original (docs/specs/009-elements/remove-background.md): read the picture with the
// reader's own access, cut it out in a worker, upload the cut-out to the gallery (embedded in an Offline document),
// then swap it in as one undoable picture change that remembers the original. Restore Original swaps back.
//
// Offered where the picker opens (an Editor, outside an embed; a locked image too, since a lock holds its place,
// not its picture): the caller passes `allowed`, and without it neither handler exists.
import { useMemo } from 'react';
import type { Element, ImageElement } from '@livedocuments/document';
import { debugLog } from '@liveworkspace/workbench/lib/debug-log';
import { useLatest } from '@liveworkspace/workbench/hooks/ui/useLatest';
import { apiFetchImageBlob } from '@/lib/api-client';
import { isDataImageId } from '@/lib/offline/offline-images';
import { track } from '@/lib/telemetry';
import { addImageFileForDocument, ImageUploadError } from '@/lib/upload-image';
import {
  CUTOUT_FAILURE_SENTENCE,
  PICTURE_CHANGED_SENTENCE,
  removeBackgroundRun,
  setRemoveBackgroundRun,
  updateRunning,
} from '@/lib/remove-background/remove-background-store';
import { DEFAULT_ESTIMATE_MS } from '@/lib/remove-background/progress';

/** How long "One background at a time" shows on the running bar. */
export const BUSY_NOTICE_MS = 4000;

export type RemoveBackgroundDeps = {
  allowed: boolean;
  elements: () => readonly Element[];
  commitPicture: (mapElements: (els: Element[]) => Element[]) => void;
  ownerId: string;
  documentId: string | null;
  shareCode: string | null;
};

type CutoutModule = typeof import('@/lib/remove-background/run-cutout');
const loadCutout = (): Promise<CutoutModule> => import('@/lib/remove-background/run-cutout');

const pictureOf = (els: readonly Element[], id: string): ImageElement | null => {
  const el = els.find((e) => e.id === id);
  return el?.type === 'image' && typeof el.imageId === 'string' && el.imageId ? el : null;
};

// A picture file's extension ending a name: an alt text that is still the uploaded file's name.
const PICTURE_EXTENSION = /\.(?:png|jpe?g|gif|webp|avif|svg|bmp|tiff?|heic|heif)$/i;

/** The cut-out's gallery name: the original's alt text without a file extension, else "Picture", with
 *  " (no background)". */
export function cutoutName(alt: string | undefined): string {
  const base =
    (alt ?? '')
      .trim()
      .replace(PICTURE_EXTENSION, '')
      .replace(/[\\/:*?"<>|]+/g, ' ')
      .trim()
      .slice(0, 80) || 'Picture';
  return `${base} (no background).png`;
}

async function readPicture(deps: RemoveBackgroundDeps, imageId: string): Promise<Blob | null> {
  try {
    if (isDataImageId(imageId)) return await (await fetch(imageId)).blob();
    return await apiFetchImageBlob(deps.ownerId, imageId, {
      documentId: deps.documentId ?? undefined,
      shareCode: deps.shareCode,
    });
  } catch {
    return null;
  }
}

const ended = (elementId: string, message: string) =>
  setRemoveBackgroundRun({ kind: 'ended', elementId, message });

/** One Remove Background, start to end. Exported for tests; the editor calls it through the hook. */
export async function removeBackgroundOf(
  elementId: string,
  deps: RemoveBackgroundDeps,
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
  let uploaded;
  try {
    uploaded = await addImageFileForDocument(deps.ownerId, deps.documentId, file);
  } catch (e) {
    if (cancelled()) return;
    return ended(
      elementId,
      e instanceof ImageUploadError ? e.message : CUTOUT_FAILURE_SENTENCE.model,
    );
  }
  if (cancelled()) return;
  // The element must still show the picture that was cut out: another person's change, a delete or an undo since
  // leaves it as it is (the cut-out stays in the gallery).
  const now = pictureOf(deps.elements(), elementId);
  if (!now || now.imageId !== source || now.originalImageId) {
    debugLog('[remove-background] picture changed; cut-out not placed');
    return ended(elementId, PICTURE_CHANGED_SENTENCE);
  }
  const cutId = uploaded.image.id;
  deps.commitPicture((els) =>
    els.map((e) =>
      e.id === elementId && e.type === 'image' && e.imageId === source && !e.originalImageId
        ? {
            ...e,
            imageId: cutId,
            originalImageId: source,
            naturalWidth: uploaded.image.width,
            naturalHeight: uploaded.image.height,
          }
        : e,
    ),
  );
  track('Element', 'Changed', 'ImageBackgroundRemoved');
  setRemoveBackgroundRun(null);
}

/** Restore Original: the picture the cut-out was made from, back on the element. */
export function restoreOriginalOf(elementId: string, deps: RemoveBackgroundDeps): void {
  if (!deps.allowed) return;
  const el = pictureOf(deps.elements(), elementId);
  if (!el?.originalImageId) return;
  deps.commitPicture((els) =>
    els.map((e) => {
      if (e.id !== elementId || e.type !== 'image' || !e.originalImageId) return e;
      const { originalImageId, ...rest } = e;
      return { ...rest, imageId: originalImageId };
    }),
  );
  track('Element', 'Changed', 'ImageOriginalRestored');
}

export function useRemoveBackground(deps: RemoveBackgroundDeps): {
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
