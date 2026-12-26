'use client';

// The editor's Inbox notices for one reader (inbox-notices.md): the page's watch over their Inbox, the rows seen in
// this browser, and the notice on screen. Each answer, in a visible tab, offers the rows that are news; they join the
// notice and are seen at once, so no other tab shows them too. Dismissing or following a link marks them gone, and a
// notice in another tab showing them closes. Answers the reader's Inbox count, every app's rows as the Inbox lists
// them, for the Explorer button (inbox-notices.md "The count"), less the rows done from the Inbox's pane that the index still lists (../data/inbox-settled), and the
// layer to draw. The first answer on a file's address is its opening ("On opening a file"): its news is seen at once
// and the notice only counts the unread rows, once per count.

import { useCallback, useEffect, useMemo, useSyncExternalStore, type ReactNode } from 'react';
import type { App, IndexClient } from '@liveworkspace/index-client';
import { appHasInbox } from '../inbox-apps';
import { inboxUnread, withoutSettled } from '../explorer/inbox/sections';
import type { InboxData } from '../data/useInbox';
import { settledStoreFor, type SettledStore } from '../data/inbox-settled';
import { createNoticeCenter, type NoticeCenter } from './center';
import { dialogOpenNow, subscribeDialogs } from '@liveworkspace/ui/toast';
import { InboxNotice } from './InboxNotice';
import { freshRows, noticeRows } from './rows';
import { openCountFor, seenStoreFor, type OpenCount, type SeenStore } from './seen';
import { inboxWatchFor, type InboxWatch } from './watch';

export type InboxNoticeEvent = 'Opened' | 'Removed';

export type InboxNoticesOptions = {
  client: IndexClient;
  app: App;
  /** The signed-in account; null for a guest or before sign-in is known, which hears nothing. */
  viewerId: string | null;
  /** The reader's display name, so a quote naming their `@handle` reads their name. */
  viewerName?: string | null;
  /** False where the editor draws no notices (an embed, a workbench frame). */
  enabled?: boolean;
  /** True while something that is not a dialog stands where a notice would (a template start panel): the notice
   *  waits, its time held, as under a dialog (inbox-notices.md "Never over a start panel"). */
  covered?: boolean;
  onTelemetry?: (event: InboxNoticeEvent) => void;
  // Stand-ins for tests.
  watch?: InboxWatch;
  seen?: SeenStore;
  settled?: SettledStore;
  center?: NoticeCenter;
  openCount?: OpenCount;
  /** The open file's address path (`location.pathname`): a new one is a new opening. */
  place?: () => string;
  now?: () => number;
};

export type InboxNotices = {
  /** The Inbox count (the sidebar's, of every app's rows), undefined until read or when off. */
  count: number | undefined;
  /** The notice layer, drawn once a page whoever else asks. */
  notices: ReactNode;
};

const pageCenter = createNoticeCenter();
// The address path whose opening each center has taken (one center a page; tests bring their own).
const openedAt = new WeakMap<NoticeCenter, string>();
const pathHere = () => (typeof location === 'undefined' ? '' : location.pathname);
const noSubscribe = () => () => {};

// One layer a page: the first hook to mount draws it, the next only when that one goes.
const owners: symbol[] = [];
const ownerListeners = new Set<() => void>();
const giveOwners = () => {
  for (const l of ownerListeners) l();
};
function useLayerOwner(on: boolean): boolean {
  const me = useMemo(() => Symbol('inbox-notices'), []);
  useEffect(() => {
    if (!on) return;
    owners.push(me);
    giveOwners();
    return () => {
      owners.splice(owners.indexOf(me), 1);
      giveOwners();
    };
  }, [on, me]);
  return useSyncExternalStore(
    (l) => {
      ownerListeners.add(l);
      return () => ownerListeners.delete(l);
    },
    () => owners[0] === me,
    () => false,
  );
}

const visibleNow = () => typeof document === 'undefined' || document.visibilityState !== 'hidden';
function subscribeVisibility(listener: () => void) {
  document.addEventListener('visibilitychange', listener);
  return () => document.removeEventListener('visibilitychange', listener);
}

export function useInboxNotices({
  client,
  app,
  viewerId,
  viewerName = null,
  enabled = true,
  covered = false,
  onTelemetry,
  watch: givenWatch,
  seen: givenSeen,
  settled: givenSettled,
  center: givenCenter,
  openCount: givenOpenCount,
  place = pathHere,
  now = Date.now,
}: InboxNoticesOptions): InboxNotices {
  const on = enabled && viewerId !== null && appHasInbox(app);
  const watch = givenWatch ?? inboxWatchFor(client);
  const center = givenCenter ?? pageCenter;
  const seen = on ? (givenSeen ?? seenStoreFor(viewerId)) : null;
  const openCount = on ? (givenOpenCount ?? openCountFor(viewerId)) : null;
  const subscribe = useCallback(
    (listener: () => void) => watch.subscribe(listener, { readNow: true, reader: viewerId }),
    [watch, viewerId],
  );
  const answer = useSyncExternalStore(
    on ? subscribe : noSubscribe,
    () => (on ? watch.current().data : null),
    () => null,
  );
  // The rows done from the Inbox's pane (here or in another tab) stay out while the index still lists them.
  const settledStore = on ? (givenSettled ?? settledStoreFor(viewerId)) : null;
  const settled = useSyncExternalStore(
    settledStore ? settledStore.subscribe : noSubscribe,
    () => settledStore?.current() ?? null,
    () => null,
  );
  const data = useMemo(
    () => (answer && settled ? withoutSettled(answer as InboxData, settled) : answer),
    [answer, settled],
  );
  const visible = useSyncExternalStore(subscribeVisibility, visibleNow, () => true);
  const notice = useSyncExternalStore(center.subscribe, center.current, () => null);
  // A dialog open over the page: the notice waits, its time held, and shows when the dialog closes.
  const waiting = on && notice !== null;
  const dialog = useSyncExternalStore(
    waiting ? subscribeDialogs : noSubscribe,
    () => waiting && dialogOpenNow(),
    () => false,
  );
  // A start panel holds it the same way: neither is a place to stand over.
  const away = dialog || (on && covered);
  useEffect(() => center.hold(away, 'dialog'), [away, center]);

  const unread = useMemo(() => (on ? inboxUnread(data, viewerId) : []), [on, data, viewerId]);

  // Each answer, while this tab is in view: what is news here joins the notice, seen at once. The first on a file's
  // address is its opening: the news is seen, and the notice counts the unread rows instead, unless that count was
  // the last one shown.
  useEffect(() => {
    if (!seen || !openCount || !data || !visible) return;
    const rows = noticeRows(data, viewerId!, app, viewerName);
    seen.prune(new Set(rows.map((r) => r.key)));
    const fresh = freshRows(rows, seen, now());
    const path = place();
    if (openedAt.get(center) !== path) {
      openedAt.set(center, path);
      if (fresh.length > 0) seen.mark(fresh);
      const n = unread.length;
      if (n === 0) return openCount.keep(0);
      if (openCount.last() === n) return;
      openCount.keep(n);
      center.offerCount({ n, href: `/explorer/inbox?at=${encodeURIComponent(unread[0]!.key)}` });
      return;
    }
    if (fresh.length === 0) return;
    seen.mark(fresh);
    center.offer(fresh);
  }, [seen, openCount, data, unread, visible, viewerId, viewerName, app, center, place, now]);

  // Dismissed or read elsewhere (another tab, the Inbox list): those rows leave the notice.
  useEffect(() => {
    if (!seen) return;
    return seen.subscribe(() => center.forget((row) => seen.gone(row)));
  }, [seen, center]);

  // Signed out, or off: no notice is left behind.
  useEffect(() => {
    if (!on) center.dismiss();
  }, [on, center]);

  const settle = useCallback(
    (event: InboxNoticeEvent) => {
      const rows = center.current()?.rows ?? [];
      seen?.mark(rows, true);
      center.dismiss();
      onTelemetry?.(event);
    },
    [center, seen, onTelemetry],
  );
  const onDismiss = useCallback(() => settle('Removed'), [settle]);
  const onFollow = useCallback(() => settle('Opened'), [settle]);
  const owner = useLayerOwner(on);
  const count = on && data ? unread.length : undefined;
  return {
    count,
    notices:
      on && owner ? (
        <InboxNotice
          notice={away ? null : notice}
          inboxHref="/explorer/inbox"
          onDismiss={onDismiss}
          onFollow={onFollow}
          onHold={center.hold}
        />
      ) : null,
  };
}
