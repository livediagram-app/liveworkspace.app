'use client';

// The reader's side of Reader Insights (docs/specs/012-collaboration/reader-insights.md "Who is counted", "What the
// reader sees", "What is recorded"; blueprint RI13, RI14). Only a reader below Editor on a document in the cloud, not
// an embed, a workbench frame or a Community visit, asks; and only once the document has opened, in an idle moment,
// so opening and paging wait on nothing here. While the api says their views are kept, the page on screen is
// followed as the view comes to rest (or the presented page slide), the clock counts it, and its numbers are sent:
// at the first count, at most every 30 seconds after, and once as the tab is hidden or closed.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { LaidOutPage } from '@livedocuments/document';
import { READER_FLUSH_MS, READER_SETTLE_MS, readerViewId } from '@livedocuments/api-schema';
import { createListeners } from '@liveworkspace/workbench/lib/listeners';
import { useViewportStoreIfAny } from '@liveworkspace/workbench/hooks/canvas/useViewportStore';
import { useEditorChrome } from '@/app/document/[id]/EditorContext';
import { pageInView } from '@/hooks/canvas/useCurrentPageFollow';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import { apiReaderStatus, apiRecordReaderView, type ReaderWho } from '@/lib/api/reader-insights';
import { browserAsksPrivacy, ReaderClock, type ShownPage } from './reader-clock';

// Whether the reader's line shows (ReaderLine): set by the recorder, read by the top-centre chrome.
let lineShown = false;
const lineListeners = createListeners();
function setLineShown(next: boolean) {
  if (lineShown === next) return;
  lineShown = next;
  lineListeners.notify();
}
/** Whether this reader's views are being recorded now, so the line saying so shows. */
export function useReaderLineShown(): boolean {
  return useSyncExternalStore(
    lineListeners.subscribe,
    () => lineShown,
    () => false,
  );
}

// One recorder a page: side by side's second canvas follows the same document and must not make a second open.
let claimed: symbol | null = null;

const IDLE_TIMEOUT_MS = 4000;
function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === 'function') {
    const id = window.requestIdleCallback(run, { timeout: IDLE_TIMEOUT_MS });
    return () => window.cancelIdleCallback(id);
  }
  const id = window.setTimeout(run, 1500);
  return () => window.clearTimeout(id);
}

/** Whether this session is one Reader Insights may count, as the editor knows it (the api decides). */
export function useReaderCandidate(): { documentId: string; who: ReaderWho } | null {
  const documentId = useEditorChrome((s) => s.documentId);
  const reader = useEditorChrome(
    (s) =>
      s.can.level !== 'edit' &&
      !s.isOwner &&
      !s.embedMode &&
      s.workbench === null &&
      s.sessionCommunity === null,
  );
  const ownerId = useEditorChrome((s) => s.selfParticipant.id);
  const shareCode = useEditorChrome((s) => s.sessionShareCode);
  const offline = useIsOfflineDocument(documentId ?? null);
  const who = useMemo<ReaderWho>(() => ({ ownerId, shareCode }), [ownerId, shareCode]);
  // Until the session knows who it is (the placeholder self), nothing is asked.
  if (!documentId || !reader || offline || ownerId === 'self') return null;
  return { documentId, who };
}

export function useReaderInsightsRecorder(pages: readonly LaidOutPage[]): void {
  const candidate = useReaderCandidate();
  const documentId = candidate?.documentId ?? null;
  const who = candidate?.who ?? null;
  const tabId = useEditorChrome((s) => s.activeTab.id);
  const presented = useEditorChrome((s) => {
    const deck = s.slideDeck;
    return deck.presentingAt === null
      ? null
      : (deck.runnable[deck.presentingAt]?.slide.pageId ?? null);
  });
  const viewport = useViewportStoreIfAny();
  // Which document the api said records this reader: another document, or none, is not recording.
  const [recordingFor, setRecordingFor] = useState<string | null>(null);
  const recording = !!documentId && recordingFor === documentId;

  // The status read: once per document, after it has opened, in an idle moment.
  useEffect(() => {
    if (!documentId || !who) return;
    let live = true;
    const cancel = whenIdle(() => {
      void apiReaderStatus(who, documentId).then((on) => {
        if (live) setRecordingFor(on ? documentId : null);
      });
    });
    return () => {
      live = false;
      cancel();
    };
  }, [documentId, who]);

  // What is on screen, for the clock: read when it runs, never a render's copy.
  const latest = useRef({ pages, tabId, presented });
  useEffect(() => {
    latest.current = { pages, tabId, presented };
  });
  const update = useRef<() => void>(() => {});

  useEffect(() => {
    if (!recording || !documentId || !who) return;
    const me = Symbol('reader');
    if (claimed !== null) return;
    claimed = me;
    setLineShown(true);
    const clock = new ReaderClock();
    const view = readerViewId();
    const privateReader = browserAsksPrivacy();
    let countTimer: ReturnType<typeof setTimeout> | undefined;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;

    const send = (force: boolean, leaving = false) => {
      const now = Date.now();
      if (!clock.due(now, force)) return;
      void apiRecordReaderView(who, documentId, clock.take(view, now, privateReader), leaving);
    };
    const onScreen = (): ShownPage | null => {
      if (document.visibilityState !== 'visible') return null;
      const { pages: list, tabId: tab, presented: slidePage } = latest.current;
      const page = slidePage ? list.find((p) => p.id === slidePage) : pageInView(list);
      if (!page) return null;
      return { tab, page: page.id, last: list[list.length - 1]?.id === page.id };
    };
    const show = () => {
      const now = Date.now();
      clock.show(onScreen(), now);
      clearTimeout(countTimer);
      const wait = clock.untilCount(now);
      if (wait === null) return;
      countTimer = setTimeout(() => {
        // The first count is the open: sent at once. A later page counting waits for the next write.
        if (clock.tick(Date.now())) send(true);
      }, wait + 20);
    };
    update.current = show;
    show();

    const off = viewport?.subscribe(() => {
      clearTimeout(settleTimer);
      settleTimer = setTimeout(show, READER_SETTLE_MS);
    });
    // Looked at every 5 seconds; `due` keeps the writes at least 30 seconds apart.
    const every = setInterval(() => {
      clock.tick(Date.now());
      send(false);
    }, READER_FLUSH_MS / 6);
    const onVisibility = () => {
      show();
      if (document.visibilityState !== 'visible') send(true, true);
    };
    const onPageHide = () => {
      clock.show(null, Date.now());
      send(true, true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      clock.show(null, Date.now());
      send(true);
      clearTimeout(countTimer);
      clearTimeout(settleTimer);
      clearInterval(every);
      off?.();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      update.current = () => {};
      claimed = null;
      setLineShown(false);
    };
  }, [recording, documentId, who, viewport]);

  // A new tab, its pages changing, or a slide presented: what is on screen is read again.
  useEffect(() => {
    update.current();
  }, [pages, tabId, presented]);
}
