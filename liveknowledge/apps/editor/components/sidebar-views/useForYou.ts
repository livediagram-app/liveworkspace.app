'use client';

// For You's model for the sidebar, the rail and the phone's Pages button (docs/specs/030-knowledgebase/
// sidebar-views.md "For You"). Approvals and due pages come from the page list as it changes; the rest from GET
// for-you, read when the sidebar mounts, when the window takes the focus, a minute on while the page is seen, and
// shortly after this person's own reading, watching or suggestions change. One read at a time.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ForYouResponse } from '@liveknowledge/api-schema';
import { useEditorChrome } from '@/app/document/[id]/EditorContext';
import { sameTabsForBar } from '@/app/document/[id]/editor-view-bars';
import { useReviewEvery } from '@/components/knowledge-settings/useReviewEvery';
import { useKnowledgeActions, useKnowledgePeople } from '@/components/knowledge/usePageKnowledge';
import { useApprovalDoor } from '@/components/knowledge/approval/usePageApproval';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import { apiForYou } from '@/lib/api/knowledge';
import { forYouModel, type ForYouModel } from '@/lib/knowledge/for-you';
import { pageKnowledgeStore } from '@/lib/knowledge/page-knowledge-store';
import { readRecentPages } from '@/lib/knowledge/recent-pages';
import { useSidebarViewState } from '@/lib/knowledge/sidebar-view-store';
import { pageWatchStore } from '@/lib/page-watch/page-watch-store';
import { readingStore } from '@/lib/required-reading/reading-store';
import { useRelativeNow } from '@/lib/relative-time';

/** How often For You reads again while the page is seen (ms). */
export const FOR_YOU_REFRESH_MS = 60_000;
/** How long after a change here it reads again, so a burst of changes is one read (ms). */
const SETTLE_MS = 800;

/** Whether this session has a For You: a person signed in, in the knowledgebase's room, over the whole of it. */
export function useForYouAvailable(): boolean {
  const documentId = useEditorChrome((s) => s.documentId);
  const offline = useIsOfflineDocument(documentId);
  const embedded = useEditorChrome((s) => !!s.embedMode);
  const signedIn = useEditorChrome((s) => !!s.accountUserId);
  // A link confined to one page (its tab scope) sees that page alone.
  const outOfScope = useEditorChrome((s) => !!s.sessionTabScope);
  return !!documentId && !offline && !embedded && signedIn && !outOfScope;
}

export type ForYou = ForYouModel & {
  /** Whether the first read has come back (or failed): the view shows its skeleton until then. */
  loaded: boolean;
  refresh: () => void;
};

export function useForYou(available: boolean): ForYou {
  const documentId = useEditorChrome((s) => s.documentId);
  const ownerId = useEditorChrome((s) => s.selfParticipant.id);
  const shareCode = useEditorChrome((s) => s.sessionShareCode);
  const self = useEditorChrome((s) => s.accountUserId ?? null);
  const activeId = useEditorChrome((s) => s.activeId);
  const tabs = useEditorChrome((s) => s.tabs, sameTabsForBar);
  const every = useReviewEvery(documentId);
  const now = useRelativeNow();
  const caller = useApprovalDoor().caller;
  const verifies = useKnowledgeActions().rights.verify;
  const { nameOf } = useKnowledgePeople();
  const kept = useSidebarViewState(documentId);
  const knowledgeVersion = useSyncExternalStore(
    pageKnowledgeStore.subscribe,
    pageKnowledgeStore.version,
    pageKnowledgeStore.version,
  );

  const [server, setServer] = useState<ForYouResponse | null>(null);
  const [loaded, setLoaded] = useState(false);
  const running = useRef<AbortController | null>(null);
  const again = useRef(false);

  const read = useCallback(
    function readForYou() {
      if (!available || !documentId) return;
      // A read under way finishes first; one more follows it, so the newest change is always read.
      if (running.current) {
        again.current = true;
        return;
      }
      const abort = new AbortController();
      running.current = abort;
      apiForYou({ ownerId, shareCode }, documentId, abort.signal)
        .then((body) => {
          if (!abort.signal.aborted) setServer(body);
        })
        .catch(() => undefined)
        .finally(() => {
          if (running.current === abort) running.current = null;
          if (!abort.signal.aborted) setLoaded(true);
          if (again.current && !abort.signal.aborted) {
            again.current = false;
            readForYou();
          }
        });
    },
    [available, documentId, ownerId, shareCode],
  );

  // Another knowledgebase, or For You gone: nothing of the last one's stays (reset while rendering, not in an effect).
  const heldFor = `${documentId ?? ''}|${available ? 1 : 0}`;
  const [shownFor, setShownFor] = useState(heldFor);
  if (shownFor !== heldFor) {
    setShownFor(heldFor);
    setServer(null);
    setLoaded(false);
  }
  useEffect(() => {
    return () => {
      running.current?.abort();
      running.current = null;
    };
  }, [documentId, available]);

  useEffect(() => {
    if (!available) return;
    read();
    const onFocus = () => read();
    const tick = window.setInterval(() => {
      if (document.visibilityState === 'visible') read();
    }, FOR_YOU_REFRESH_MS);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(tick);
      window.removeEventListener('focus', onFocus);
    };
  }, [available, read]);

  // The person's own reading, watching and a suggestion decided here: read again once they settle.
  useEffect(() => {
    if (!available) return;
    let timer = 0;
    const soon = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(read, SETTLE_MS);
    };
    const offs = [readingStore.subscribe(soon), pageWatchStore.subscribe(soon)];
    return () => {
      window.clearTimeout(timer);
      offs.forEach((off) => off());
    };
  }, [available, read]);
  const suggestionsKey = documentId
    ? JSON.stringify(pageKnowledgeStore.suggestionCountsOf(documentId, knowledgeVersion) ?? null)
    : '';
  const firstSuggestions = useRef(true);
  useEffect(() => {
    if (firstSuggestions.current) {
      firstSuggestions.current = false;
      return;
    }
    const timer = window.setTimeout(read, SETTLE_MS);
    return () => window.clearTimeout(timer);
  }, [suggestionsKey, read]);

  const model = useMemo(() => {
    void knowledgeVersion;
    if (!available)
      return { sections: [], count: 0, nextReviewAt: undefined } satisfies ForYouModel;
    return forYouModel({
      pages: tabs,
      fieldsOf: pageKnowledgeStore.fieldsOf,
      every,
      now,
      self,
      caller,
      verifies,
      server,
      recent: readRecentPages(documentId),
      activeId,
      snoozed: kept.snoozed,
      watchSeenAt: kept.watchSeenAt,
      nameOf: (id) => nameOf(id),
    });
  }, [
    available,
    tabs,
    every,
    now,
    self,
    caller,
    verifies,
    server,
    documentId,
    activeId,
    kept.snoozed,
    kept.watchSeenAt,
    nameOf,
    knowledgeVersion,
  ]);
  return useMemo(() => ({ ...model, loaded, refresh: read }), [model, loaded, read]);
}
