// The background (extension.md): the one holder of the token, the surfaces' calls, the toolbar badge, polling for
// the Inbox and calls, notifications, keyboard shortcuts and the right-click menu.
import type { AppName } from '@liveworkspace/sites';
import { readSettings, writeSettings, onSettings, type Settings } from '../shared/settings';
import { serve, type HandlerMap } from '../shared/rpc';
import type { LiveCall } from '../shared/types';
import { createApi } from './api';
import { ASK_PENDING_KEY, ASK_PORT, serveAsk, type AskContext, type PendingAsk } from './ask';
import { createAuth } from './auth';
import { createCalls } from './calls';
import { createDestinations } from './destinations';
import { createInbox } from './inbox';
import { createItems } from './items';
import { createLinks, syncLinks } from './links';
import { actingTab, showOverlay } from './overlay';
import { newUrl, openCallWindow, openPanel, openTab, signInUrl, signOut, takePanelItem } from './open';

export const POLL_ALARM = 'poll';
export const POLL_MINUTES = 1;
const NOTIFY_KEY = 'inboxNotified';

const auth = createAuth();
const api = createApi(auth);
const items = createItems(api);
const inbox = createInbox(api, auth);
const calls = createCalls();
const destinations = createDestinations(api);
const links = createLinks(api);

let lastLive: LiveCall[] = [];

export const handlers = {
  // Who is signed in; `fresh` asks liveworkspace.app again rather than trusting the held token.
  session: (arg: { fresh?: boolean } = {}) => auth.session(Boolean(arg?.fresh)),
  signIn: async () => openTab(signInUrl()),
  signOut: async () => {
    await signOut();
    await auth.forget();
    await refreshBadge();
  },
  settings: async () => readSettings(),
  saveSettings: async (change: Partial<Settings>) => writeSettings(change),

  home: async (arg: { team?: string | null } = {}) => {
    const home = await items.home(arg);
    lastLive = home.live;
    return home;
  },
  search: items.search,
  pins: async () => items.pins(),
  pin: items.pin,
  shared: async () => items.shared(),
  item: items.item,
  preview: items.preview,
  latest: items.latest,

  inbox: async () => {
    const view = await inbox.read();
    await paintBadge(view.count);
    return view;
  },
  markAllRead: async () => {
    const view = await inbox.markAllRead();
    await paintBadge(view.count);
    return view;
  },
  markRead: inbox.markRead,
  reply: inbox.reply,

  open: async (arg: { url: string }, sender) => openTab(arg.url, (await actingTab(sender)) ?? undefined),
  newItem: async (arg: { app: AppName; team?: string | null }, sender) =>
    openTab(newUrl(arg.app, arg.team), (await actingTab(sender)) ?? undefined),
  openInPanel: async (arg: { itemId?: string }, sender) => {
    const tab = await actingTab(sender);
    if (tab?.windowId !== undefined) await openPanel(tab.windowId, arg.itemId);
  },
  panelItem: async () => takePanelItem(),
  /** Ask AI about a page or a selection: the side panel opens on Ask with it as context. */
  openAsk: async (arg: { question?: string; context?: AskContext }, sender) => {
    await chrome.storage.session.set({ [ASK_PENDING_KEY]: { ...arg, at: Date.now() } });
    const tab = await actingTab(sender);
    if (tab?.windowId !== undefined) await openPanel(tab.windowId);
  },
  takeAsk: async () => {
    const held = (await chrome.storage.session.get(ASK_PENDING_KEY))[ASK_PENDING_KEY] as PendingAsk | undefined;
    if (held) await chrome.storage.session.remove(ASK_PENDING_KEY);
    return held && Date.now() - held.at < 60_000 ? held : null;
  },
  joinCall: async (arg: { link: string }) => {
    const win = await openCallWindow(arg.link);
    if (win?.id !== undefined) calls.opened(win.id);
    await refreshBadge();
  },
  liveCalls: async () => lastLive,
  commandBar: async (arg: { query?: string } = {}, sender) => {
    const tab = await actingTab(sender);
    return tab?.id !== undefined ? showOverlay(tab.id, { overlay: 'command', query: arg?.query }) : false;
  },
  capture: async (_arg: undefined, sender) => {
    const tab = await actingTab(sender);
    return tab?.id !== undefined ? showOverlay(tab.id, { overlay: 'capture' }) : false;
  },
  /** The visible part of the sender's tab as a PNG, for Capture to crop. */
  captureVisible: async (_arg: undefined, sender) => {
    const tab = await actingTab(sender);
    if (tab?.windowId === undefined) throw new Error('No tab to capture');
    return chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
  },
  places: destinations.places,
  send: destinations.send,
  undoSend: destinations.undoSend,
  summarise: destinations.summarise,
  ...links,
} satisfies HandlerMap;

export type Handlers = typeof handlers;

chrome.runtime.onMessage.addListener(serve(handlers));
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === ASK_PORT) serveAsk(api, port);
});

// --- The badge ---------------------------------------------------------------------------------------------------

async function paintBadge(count: number | null) {
  const inCall = calls.inCall();
  await chrome.action.setBadgeBackgroundColor({ color: inCall ? '#059669' : '#dc2626' });
  await chrome.action.setBadgeTextColor?.({ color: '#ffffff' });
  const text = count && count > 0 ? (count > 99 ? '99+' : String(count)) : inCall ? ' ' : '';
  await chrome.action.setBadgeText({ text });
}

async function refreshBadge() {
  const session = await auth.session().catch(() => ({ signedIn: false }) as const);
  if (!session.signedIn) {
    await chrome.action.setBadgeText({ text: '' });
    await chrome.action.setTitle({ title: 'liveworkspace: sign in' });
    return;
  }
  await chrome.action.setTitle({ title: 'liveworkspace' });
  const view = await inbox.read().catch(() => inbox.last());
  await paintBadge(view?.count ?? null);
}

calls.onChange(() => void paintBadge(inbox.last()?.count ?? null));
auth.onChange(() => void refreshBadge());

// --- Polling and notifications -----------------------------------------------------------------------------------

async function poll() {
  const session = await auth.session().catch(() => ({ signedIn: false }) as const);
  if (!session.signedIn) return refreshBadge();
  const settings = await readSettings();
  const view = await inbox.read().catch(() => null);
  if (view) {
    await paintBadge(view.count);
    if (settings.inboxNotifications) await notifyInbox(view.rows.filter((r) => r.unread && r.kind !== 'call'));
  }
  const home = await items.home({}).catch(() => null);
  if (home) {
    lastLive = home.live;
    const fresh = await calls.fresh(home.live);
    if (settings.callNotifications) for (const call of fresh) notifyCall(call);
  }
}

async function notifyInbox(rows: { key: string; who: string; text: string; quote: string | null; url: string }[]) {
  const stored = (await chrome.storage.session.get(NOTIFY_KEY))[NOTIFY_KEY] as string[] | undefined;
  const seen = new Set(stored ?? []);
  await chrome.storage.session.set({ [NOTIFY_KEY]: [...new Set([...seen, ...rows.map((r) => r.key)])].slice(-200) });
  // The first look only learns what is there: no burst of old rows when the browser starts.
  if (!stored) return;
  for (const row of rows.filter((r) => !seen.has(r.key)).slice(0, 3)) {
    chrome.notifications.create(`open:${row.url}`, {
      type: 'basic',
      iconUrl: 'icons/icon-128.png',
      title: `${row.who} ${row.text}`,
      message: row.quote ?? '',
      buttons: [{ title: 'Open' }],
    });
  }
}

function notifyCall(call: LiveCall) {
  chrome.notifications.create(`join:${call.link}`, {
    type: 'basic',
    iconUrl: 'icons/icon-128.png',
    title: `A call started in ${call.title}`,
    message: call.names.length ? `${call.names.join(', ')} ${call.names.length === 1 ? 'is' : 'are'} in it` : '',
    buttons: [{ title: 'Join' }],
    requireInteraction: true,
  });
}

function actOnNotification(id: string) {
  if (id.startsWith('join:')) void handlers.joinCall({ link: id.slice(5) });
  else if (id.startsWith('open:')) void openTab(id.slice(5));
  chrome.notifications.clear(id);
}
chrome.notifications.onClicked.addListener(actOnNotification);
chrome.notifications.onButtonClicked.addListener((id) => actOnNotification(id));

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === POLL_ALARM) void poll();
});

// --- Shortcuts and the right-click menu -------------------------------------------------------------------------

chrome.commands.onCommand.addListener(async (command, tab) => {
  const target = tab ?? (await actingTab());
  if (target?.id === undefined) return;
  const shown =
    command === 'command-bar'
      ? await showOverlay(target.id, { overlay: 'command' })
      : command === 'capture'
        ? await showOverlay(target.id, { overlay: 'capture' })
        : true;
  // A page the browser keeps extensions out of: the popup's search instead.
  if (!shown) await chrome.action.openPopup?.().catch(() => undefined);
});

const MENU = {
  clip: 'clip-selection',
  ask: 'ask-selection',
  capture: 'capture-area',
  panel: 'open-side-panel',
} as const;

function buildMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: MENU.clip, title: 'Clip “%s” to liveworkspace', contexts: ['selection'] });
    chrome.contextMenus.create({ id: MENU.ask, title: 'Ask AI about this', contexts: ['selection'] });
    chrome.contextMenus.create({ id: MENU.capture, title: 'Capture part of this page', contexts: ['page', 'image'] });
    chrome.contextMenus.create({ id: MENU.panel, title: 'Open the liveworkspace side panel', contexts: ['page'] });
  });
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (tab?.id === undefined) return;
  if (info.menuItemId === MENU.clip) await showOverlay(tab.id, { overlay: 'clip', text: info.selectionText ?? '' });
  else if (info.menuItemId === MENU.ask) await showOverlay(tab.id, { overlay: 'ask', text: info.selectionText ?? '' });
  else if (info.menuItemId === MENU.capture) await showOverlay(tab.id, { overlay: 'capture' });
  else if (info.menuItemId === MENU.panel && tab.windowId !== undefined) await chrome.sidePanel.open({ windowId: tab.windowId });
});

// --- Start ---------------------------------------------------------------------------------------------------------

async function start() {
  buildMenus();
  await chrome.alarms.create(POLL_ALARM, { periodInMinutes: POLL_MINUTES, delayInMinutes: 0.05 });
  await chrome.sidePanel.setPanelBehavior?.({ openPanelOnActionClick: false }).catch(() => undefined);
  await syncLinks(await readSettings());
  await refreshBadge();
}

chrome.runtime.onInstalled.addListener(() => void start());
chrome.runtime.onStartup.addListener(() => void start());
onSettings((settings) => void syncLinks(settings));
