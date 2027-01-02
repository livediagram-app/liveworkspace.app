// A linked file as this reader has it, for one element (./linked-file-reads), and its pictures as they load
// (./linked-file-pictures). liveworkspace/docs/specs/004-index/linked-files.md "What is drawn".
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { extensionOf, FILE_THUMB_SIDE, type FileSummary } from '@liveworkspace/files';
import type { ImageBlobState } from '../../hooks/persistence/useImageBlobUrl';
import { linkedFileReads, type LinkedFileRead } from './linked-file-reads';
import { linkedFileAddress, takeLinkedThumb } from './linked-file-pictures';

const LOADING: LinkedFileRead = { status: 'loading' };
const nothing = () => {};

export function useLinkedFile(id: string | null): LinkedFileRead {
  const watch = useCallback(
    (onChange: () => void) => (id === null ? nothing : linkedFileReads.watch(id, onChange)),
    [id],
  );
  return useSyncExternalStore(
    watch,
    () => (id === null ? LOADING : linkedFileReads.get(id)),
    () => LOADING,
  );
}

// An answer, kept with what it answers, so a change of file reads as loading and never as the last one's picture.
type Answer = { key: string; src: string | null };

/** The thumbnail to draw: undefined while it loads, null when there is none to be had. */
export function useLinkedThumb(id: string, version: number | undefined): string | null | undefined {
  const key = `${id} ${version}`;
  const [answer, setAnswer] = useState<Answer | null>(null);
  useEffect(() => {
    if (version === undefined) return;
    let live = true;
    const { url, release } = takeLinkedThumb(id, version);
    void url.then((src) => live && setAnswer({ key, src }));
    return () => {
      live = false;
      release();
    };
  }, [id, version, key]);
  if (version === undefined) return null;
  return answer?.key === key ? answer.src : undefined;
}

// Kinds of picture a still, flat thumbnail is no stand-in for: one that may move, and one drawn sharp at any size.
const WHOLE_ONLY = new Set(['gif', 'webp', 'apng', 'svg']);

/** Whether a photo is drawn from the file itself: its thumbnail has too few pixels for the size it is on screen. */
export function needsWholePicture(name: string, file: FileSummary, screenPx: number): boolean {
  if (file.thumb === undefined || WHOLE_ONLY.has(extensionOf(name).toLowerCase())) return true;
  return (
    screenPx > FILE_THUMB_SIDE && Math.max(file.width ?? 0, file.height ?? 0) > FILE_THUMB_SIDE
  );
}

/** A photo to draw: its thumbnail at once, the file itself once `whole` is asked for and has loaded. `broken` when neither
 *  can be drawn. */
export function useLinkedPicture(id: string, file: FileSummary, whole: boolean): ImageBlobState {
  const thumb = useLinkedThumb(id, file.thumb);
  const [full, setFull] = useState<Answer | null>(null);
  // Once its own bytes are drawn they stay: a zoom back out never goes back to the smaller one.
  const own = full?.key === id ? full.src : undefined;
  const wanted = (whole || thumb === null) && own === undefined;
  useEffect(() => {
    if (!wanted) return;
    let live = true;
    void linkedFileAddress(id).then((src) => {
      if (!live) return;
      setFull({ key: id, src });
      // Refused, or not there any more: the file says which.
      if (src === null) void linkedFileReads.lookAgain(id);
    });
    return () => {
      live = false;
    };
  }, [id, wanted]);
  const src = own ?? thumb;
  if (src) return { status: 'ready', src };
  return own === null && thumb === null ? { status: 'broken' } : { status: 'loading' };
}
