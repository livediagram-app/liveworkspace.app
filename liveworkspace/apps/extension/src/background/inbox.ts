// The person's Inbox (extension.md "Toolbar popup"): its unread count, as the Explorer counts it, and its newest rows;
// Reply on a thread in place through the thread's own app (the Explorer's inbox actions); Mark All Read.
import { inboxCount } from '@liveworkspace/explorer/inbox-count';
import { threadMentioner, threadSigner } from '@liveworkspace/explorer/comment-rules';
import { createInboxActions, type InboxApi } from '@liveworkspace/explorer/inbox-actions';
import type { InboxTarget } from '@liveworkspace/explorer';
import {
  actionKey,
  callKey,
  isInboxRowUnread,
  threadKey,
  type InboxResponse,
} from '@liveworkspace/index-client';
import { APP_ITEMS, isAppName, type AppName } from '@liveworkspace/sites';
import { appHasInbox } from '@liveworkspace/explorer/inbox-apps';
import { appOrigin, workspaceOrigin } from '../shared/env';
import type { InboxRowView, InboxView } from '../shared/types';
import { fromIndex, type Api } from './api';
import { refuseAfterSignOut, type Auth } from './auth';

export const INBOX_ROWS = 20;

/** Where a row opens: the Explorer's Inbox with that message chosen (the `?at=` arrival, inbox-notices.md), on the
 *  row's app's address, or liveworkspace.app's for an app with no Inbox, whose Explorer lists every app's. */
export const inboxRowUrl = (app: AppName, key: string) =>
  `${appHasInbox(app) ? appOrigin(app) : workspaceOrigin()}/explorer/inbox?at=${encodeURIComponent(key)}`;

export function inboxRows(data: InboxResponse, viewer: string | null): InboxRowView[] {
  const rows: InboxRowView[] = [];
  const unread = (key: string, at: number) => isInboxRowUnread(key, at, data.read);
  for (const t of data.threads) {
    if (t.resolved || !isAppName(t.app)) continue;
    const key = threadKey(t);
    // The viewer's own comment is not news, nor their assistant's remark with their token; but an assistant's ask is
    // for them whoever's token wrote it (inbox-notices.md "What notifies", as the editors' notices read it).
    const asks = t.asks === true;
    const own = Boolean(viewer && t.latestAuthorId === viewer) && !(t.latestAgent && asks);
    rows.push({
      key,
      kind: 'thread',
      app: t.app,
      itemId: t.itemId,
      itemTitle: t.itemTitle,
      tabId: t.tabId,
      elementId: t.elementId,
      who: t.mentionsYou && !asks ? threadMentioner(t, viewer) : threadSigner(t, viewer),
      colour: t.latestAuthorColor || null,
      text: asks
        ? 'asked for your response on'
        : t.mentionsYou
          ? 'mentioned you on'
          : 'commented on',
      quote: t.latestText || null,
      at: t.latestAt,
      unread: !own && unread(key, t.latestAt),
      url: inboxRowUrl(t.app, key),
      canReply: true,
      live: false,
    });
  }
  for (const a of data.actions) {
    if (a.status !== 'open' || !isAppName(a.app) || (viewer && a.assigneeId !== viewer)) continue;
    const key = actionKey(a);
    rows.push({
      key,
      kind: 'action',
      app: a.app,
      itemId: a.itemId,
      itemTitle: a.itemTitle,
      tabId: a.tabId,
      elementId: a.elementId,
      who: a.assignerName || 'Someone',
      colour: null,
      text: `assigned you ${a.card?.title || a.name || a.elementLabel} on`,
      quote: a.description || null,
      at: a.updatedAt,
      unread: unread(key, a.updatedAt),
      url: inboxRowUrl(a.app, key),
      canReply: false,
      live: false,
      // A card they handed themselves is in their Inbox and its count, but is not news (inbox-notices.md).
      ...(viewer && a.assignerId === viewer ? { own: true } : {}),
    });
  }
  for (const c of data.calls ?? []) {
    if (!isAppName(c.app)) continue;
    const key = callKey(c);
    rows.push({
      key,
      kind: 'call',
      app: c.app,
      itemId: c.itemId,
      itemTitle: c.itemTitle,
      tabId: '',
      elementId: '',
      who: c.byName,
      colour: null,
      text: c.live ? 'is in a call on' : 'called about',
      quote: null,
      at: c.at,
      unread: c.live,
      url: inboxRowUrl(c.app, key),
      canReply: false,
      live: c.live,
    });
  }
  return rows.sort((a, b) => b.at - a.at).slice(0, INBOX_ROWS);
}

const targetOf = (
  row: Pick<InboxRowView, 'app' | 'itemId' | 'tabId' | 'elementId'>,
): InboxTarget => ({
  kind: 'Thread',
  app: row.app,
  itemId: row.itemId,
  tabId: row.tabId,
  elementId: row.elementId,
  actionId: null,
  local: false,
});

export function createInbox(api: Api, auth: Auth, signOuts: () => number = () => 0) {
  let last: InboxView | null = null;
  const listeners = new Set<(view: InboxView) => void>();

  const appApi =
    (app: AppName): InboxApi =>
    async (path, init) => {
      const token = await auth.require();
      const headers = new Headers({ authorization: `Bearer ${token}` });
      if (init.body !== undefined) headers.set('content-type', 'application/json');
      return fetch(`${appOrigin(app)}/api${path}`, {
        method: init.method,
        headers,
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
        credentials: 'omit',
        signal: init.signal,
      });
    };
  const actions = createInboxActions({ api: (app) => (isAppName(app) ? appApi(app) : null) });

  async function read(): Promise<InboxView> {
    const before = signOuts();
    const [data, session] = await Promise.all([
      api.index.inbox({ limit: 100 }).catch(fromIndex),
      auth.session(),
    ]);
    refuseAfterSignOut(before, signOuts());
    const viewer = session.signedIn ? session.sub : null;
    const view = { count: inboxCount(data, viewer) ?? 0, rows: inboxRows(data, viewer) };
    last = view;
    for (const listen of listeners) listen(view);
    return view;
  }

  return {
    read,
    last: () => last,
    /** Drops what is held in memory: the person signed out. */
    forget: () => {
      last = null;
    },
    onChange: (listen: (view: InboxView) => void) => {
      listeners.add(listen);
      return () => listeners.delete(listen);
    },
    async markAllRead() {
      await api.index.markInbox({ all: true }).catch(fromIndex);
      return read();
    },
    /** One row read; the Inbox read again, so the badge's count can follow (as Mark All Read's does). */
    async markRead(arg: { key: string; at: number }) {
      await api.index.markInbox({ read: [arg] }).catch(fromIndex);
      return read();
    },
    async reply(arg: {
      row: Pick<InboxRowView, 'app' | 'itemId' | 'tabId' | 'elementId'>;
      text: string;
    }) {
      const text = arg.text.trim();
      if (!text) return;
      if (!APP_ITEMS[arg.row.app] || !actions.reply) throw new Error('Reply is not offered here');
      await actions.reply(targetOf(arg.row), text);
    },
  };
}

export type Inbox = ReturnType<typeof createInbox>;
