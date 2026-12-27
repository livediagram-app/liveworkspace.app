'use client';

// The previews remade after this person's changes (docs/specs/031-photo/photo-store.md "Previews"): a moment after the
// last change to a photo, its composite scaled down, uploaded and named on the photo. Kept by page, not by the page in
// focus: one owed is made though the person has gone on to another page, and an undo or a redo owes one too (the state
// it brings back may never have had its own). One still owed as the design closes is remembered in this browser
// (owed-previews.ts) and owed again when the tab is next open for editing.
import { useEffect, useRef } from 'react';
import { photosOf, withPhoto, type Tab } from '@livedesign/design';
import { diffPhoto, PHOTO_PREVIEW_DELAY_MS, type Photo } from '@livedesign/photo-engine';
import { useStableCallbacks } from '@liveworkspace/workbench/hooks/ui/useStableCallbacks';
import type { PixelsStore } from '@/lib/photo-editor/pixels-store';
import {
  forgetOwedPreview,
  rememberOwedPreview,
  takeOwedPreviews,
} from '@/lib/photo-editor/owed-previews';
import type { PhotoRuntime } from '@/lib/photo-editor/runtime';
import type { PhotoSession } from '@/lib/photo-editor/session';
import { photoUploads } from '@/lib/photo-editor/upload-queue';

type RawPhotos = Readonly<Record<string, Photo | undefined>>;
const rawPhotos = (tab: Tab) => (tab.photos ?? {}) as RawPhotos;

/** One picture: the same layers at the same size, whatever its preview. */
const samePicture = (a: Photo, b: Photo) => diffPhoto(a, b).every((op) => op.op === 'preview');

/** As a tab keeps it: what is drawn and what the tab says are compared read the same way. */
const read = (pageId: string, photo: Photo | undefined) =>
  photosOf({ photos: { [pageId]: photo } })[pageId];

type Owed = {
  tabId: string;
  pageId: string;
  // As it last stood in its tab.
  photo: Photo;
  timer: ReturnType<typeof setTimeout>;
};

export function usePhotoPreviews({
  activeTab,
  depth,
  tickTabs,
  store,
  rt,
  sessionNow,
  designId,
  canEdit,
  editable,
  tabIds,
  lockedTabIds,
}: {
  activeTab: Tab;
  // The undo steps behind the tab: moved by this person's edits, undos and redos, never by someone else's change.
  depth: number;
  tickTabs: (map: (tabs: Tab[]) => Tab[]) => void;
  store: PixelsStore | null;
  rt: PhotoRuntime | null;
  // The session of the page in focus, at its newest.
  sessionNow: () => PhotoSession | null;
  designId: string | null;
  // This person edits photos in this design (an Editor).
  canEdit: boolean;
  // The open tab has landed and takes edits now.
  editable: boolean;
  // The design's tabs, or null when this person sees only some of them.
  tabIds: readonly string[] | null;
  // Those locked, whichever is open.
  lockedTabIds: readonly string[];
}): (tabId: string, pageId: string, photo: Photo) => void {
  const resume = canEdit && editable;
  // By tab and page; an entry replaced or gone makes the one being made moot.
  const owed = useRef(new Map<string, Owed>());
  const { make, owe, resumeOwed } = useStableCallbacks({
    owe: (tabId: string, pageId: string, photo: Photo) => {
      const key = `${tabId} ${pageId}`;
      const was = owed.current.get(key);
      if (was) clearTimeout(was.timer);
      const next: Owed = {
        tabId,
        pageId,
        photo,
        timer: setTimeout(() => void make(key, next), PHOTO_PREVIEW_DELAY_MS),
      };
      owed.current.set(key, next);
      if (designId) rememberOwedPreview(designId, tabId, pageId, photo.preview);
    },
    resumeOwed: () => {
      if (!designId) return;
      const photos = rawPhotos(activeTab);
      for (const pageId of takeOwedPreviews(designId, activeTab, tabIds)) {
        const photo = photos[pageId];
        if (photo && !owed.current.has(`${activeTab.id} ${pageId}`))
          owe(activeTab.id, pageId, photo);
      }
    },
    make: async (key: string, mine: Owed) => {
      const { tabId, pageId } = mine;
      const photo = read(pageId, mine.photo);
      const moot = () => owed.current.get(key) !== mine;
      // Locked meanwhile (this tab open or another), or this person's editing taken away: it stays remembered, owed
      // again when the tab is next open for editing.
      const open = tabId === activeTab.id ? editable : !lockedTabIds.includes(tabId);
      if (!canEdit || !open) return void owed.current.delete(key);
      const s = sessionNow();
      // One still fetching its tiles may be let go before they come: the photo gets a session of its own then.
      const inFocus = s?.tabId === tabId && s.pageId === pageId && !s.loading ? s : null;
      if (!store || !rt || !photo) return void owed.current.delete(key);
      const tab = { id: tabId, photos: { [pageId]: photo } };
      const { session, done } = await rt.loadedSession(tab, pageId, store, inFocus);
      try {
        const drawn = session.photo;
        const r = moot() ? null : await rt.previewRaster(drawn, session.lookup(), moot);
        const entry = r && !moot() ? await rt.encodePreview(r) : null;
        if (!r || !entry || moot()) return;
        if (entry.id === drawn.preview) {
          if (designId) forgetOwedPreview(designId, tabId, pageId);
          return;
        }
        const blob = new Blob([entry.bytes as Uint8Array<ArrayBuffer>], { type: entry.type });
        store.put(entry.id, r.data, blob);
        photoUploads.enqueue(tabId, [entry]);
        if (inFocus && sessionNow() === inFocus) return inFocus.commitPreview(entry.id);
        // No session holds the page: named on the photo as it is now, if that is still the picture drawn.
        const was = read(pageId, drawn);
        tickTabs((ts) =>
          ts.map((t) => {
            const now = t.id === tabId ? photosOf(t)[pageId] : undefined;
            if (!now || !was || !samePicture(was, now)) return t;
            return withPhoto(t, pageId, { ...now, preview: entry.id, rev: (now.rev ?? 0) + 1 });
          }),
        );
      } finally {
        done();
        if (!moot()) owed.current.delete(key);
      }
    },
  });

  const seen = useRef({ tabId: activeTab.id, depth, photos: rawPhotos(activeTab) });
  useEffect(() => {
    const was = seen.current;
    const photos = rawPhotos(activeTab);
    seen.current = { tabId: activeTab.id, depth, photos };
    if (was.tabId !== activeTab.id) return;
    if (was.photos === photos) return;
    // One owed is made of the photo as it last stood here.
    for (const o of owed.current.values()) {
      const photo = o.tabId === activeTab.id ? photos[o.pageId] : undefined;
      if (photo) o.photo = photo;
    }
    if (was.depth === depth) return;
    for (const [pageId, photo] of Object.entries(photos)) {
      if (!photo || !was.photos[pageId] || was.photos[pageId] === photo) continue;
      const [before, now] = [read(pageId, was.photos[pageId]), read(pageId, photo)];
      if (before && now && !samePicture(before, now)) owe(activeTab.id, pageId, photo);
    }
  }, [activeTab, depth, owe]);

  const tabId = activeTab.id;
  useEffect(() => {
    if (resume) resumeOwed();
  }, [resume, designId, tabId, resumeOwed]);

  useEffect(() => {
    const all = owed.current;
    return () => {
      for (const o of all.values()) clearTimeout(o.timer);
      all.clear();
    };
  }, []);
  return owe;
}
