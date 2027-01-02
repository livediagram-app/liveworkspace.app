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
import { serveExternal } from './external';
import { createInbox } from './inbox';
import { createItems } from './items';
import { forgetPerson, keepFor } from './kept';
import { createLinks, syncLinks } from './links';
import { notificationAction, notifyCall, notifyInbox, paintBadge as paint } from './notify';
import { actingTab, showOverlay } from './overlay';
import { createReloadForUnknown } from '../shared/stale';
import {
  newUrl,
  openCallWindow,
  openPanel,
  openTab,
  senderWindow,
  signInUrl,
  signOut,
  takeForPanel,
  takePanelItem,
} from './open';

export const POLL_ALARM = 'poll';
export const POLL_MINUTES = 1;

const auth = createAuth({ keepFor });
const api = createApi(auth);
// Who is signed in, so an item's latest change by them reads as "You".
const me = async () => {
  const s = await auth.session(false);
  return s.signedIn ? s.sub : null;
};
// Counts the sign-outs: a list asked for before one is never kept.
let signOuts = 0;
const items = createItems(api, me, () => signOuts);
const inbox = createInbox(api, auth, () => signOuts);
const calls = createCalls();
const destinations = createDestinations(api);
const links = createLinks(api, me);

let lastLive: LiveCall[] = [];

export const handlers = {
  // Who is signed in; `fresh` asks liveworkspace.app again rather than trusting the held token.
  session: (arg: { fresh?: boolean } = {}) => auth.session(Boolean(arg?.fresh)),
  signIn: async () => openTab(signInUrl()),
  signOut: async () => {
    if (await signOut()) return signedOut();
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
  search: (arg: Parameters<typeof items.search>[0]) => items.search(arg),
  pins: async () => items.pins(),
  pin: (arg: Parameters<typeof items.pin>[0]) => items.pin(arg),
  shared: async () => items.shared(),
  shareLink: (arg: Parameters<typeof items.shareLink>[0]) => items.shareLink(arg),
  trash: (arg: Parameters<typeof items.trash>[0]) => items.trash(arg),
  restore: (arg: Parameters<typeof items.restore>[0]) => items.restore(arg),
  item: (arg: Parameters<typeof items.item>[0]) => items.item(arg),
  preview: (arg: Parameters<typeof items.preview>[0]) => items.preview(arg),
  latest: (arg: Parameters<typeof items.latest>[0]) => items.latest(arg),
  history: (arg: Parameters<typeof items.history>[0]) => items.history(arg),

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
  markRead: async (arg: Parameters<typeof inbox.markRead>[0]) => {
    const view = await inbox.markRead(arg);
    await paintBadge(view.count);
    return view;
  },
  reply: (arg: Parameters<typeof inbox.reply>[0]) => inbox.reply(arg),

  open: async (arg: { url: string }, sender) =>
    openTab(arg.url, (await actingTab(sender)) ?? undefined),
  newItem: async (arg: { app: AppName; team?: string | null }, sender) =>
    openTab(newUrl(arg.app, arg.team), (await actingTab(sender)) ?? undefined),
  openInPanel: async (arg: { itemId?: string }, sender) => {
    // Kept inside the asking click: no await before the panel opens when the sender's tab names the window.
    const windowId = senderWindow(sender) ?? (await actingTab(sender))?.windowId;
    if (windowId !== undefined) await openPanel(windowId, arg.itemId);
  },
  panelItem: async (arg: { windowId?: number } | undefined) => takePanelItem(arg?.windowId),
  /** Ask AI about a page or a selection: the side panel opens on Ask with it as context. */
  openAsk: async (arg: { question?: string; context?: AskContext }, sender) => {
    const windowId = senderWindow(sender) ?? (await actingTab(sender))?.windowId;
    const held: PendingAsk = { ...arg, at: Date.now(), windowId };
    const hold = () => chrome.storage.session.set({ [ASK_PENDING_KEY]: held });
    if (windowId !== undefined) await openPanel(windowId, undefined, hold);
    else await hold();
  },
  takeAsk: async (arg: { windowId?: number } | undefined) => {
    const held = await takeForPanel<PendingAsk>(ASK_PENDING_KEY, arg?.windowId);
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
    return tab?.id !== undefined
      ? showOverlay(tab.id, { overlay: 'command', query: arg?.query })
      : false;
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
  places: (arg: Parameters<typeof destinations.places>[0]) => destinations.places(arg),
  send: (arg: Parameters<typeof destinations.send>[0]) => destinations.send(arg),
  undoSend: (arg: Parameters<typeof destinations.undoSend>[0]) => destinations.undoSend(arg),
  summarise: (arg: Parameters<typeof destinations.summarise>[0]) => destinations.summarise(arg),
  ...links,
} satisfies HandlerMap;

export type Handlers = typeof handlers;

chrome.runtime.onMessage.addListener(serve(handlers, { onUnknown: createReloadForUnknown() }));
// liveworkspace's own pages asking whether it is installed (external.ts).
chrome.runtime.onMessageExternal.addListener(
  serveExternal(chrome.runtime.getManifest().version, undefined, undefined, signedOut),
);
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === ASK_PORT) serveAsk(api, port);
});

// --- The badge ---------------------------------------------------------------------------------------------------

const paintBadge = (count: number | null) => paint(count, calls.inCall());

async function refreshBadge() {
  const session = await auth.session().catch(() => null);
  // No answer (offline, a busy server) says nothing about who is signed in: the button stays as it was.
  if (!session) return;
  if (!session.signedIn) {
    await chrome.action.setBadgeText({ text: '' });
    await chrome.action.setTitle({ title: 'liveworkspace: sign in' });
    return;
  }
  await chrome.action.setTitle({ title: 'liveworkspace' });
  const view = await inbox.read().catch(() => inbox.last());
  await paintBadge(view?.count ?? null);
}

/** What is held in memory of the person's. */
function forgetHeld() {
  lastLive = [];
  items.forget();
  inbox.forget();
}

/** The person signed out in this browser (extension.md "Sign-in"): everything kept for them goes now, whatever the
 *  network says; then liveworkspace.app is asked who is signed in. */
async function signedOut() {
  signOuts += 1;
  await auth.forget();
  forgetHeld();
  await chrome.action.setBadgeText({ text: '' });
  try {
    await forgetPerson();
  } finally {
    void refreshBadge();
  }
}

calls.onChange(() => void paintBadge(inbox.last()?.count ?? null));
auth.onChange((_signedIn, before) => {
  if (before !== null) forgetHeld();
  void refreshBadge();
});

// --- Polling and notifications -----------------------------------------------------------------------------------

async function poll() {
  const session = await auth.session().catch(() => null);
  if (!session) return;
  if (!session.signedIn) return refreshBadge();
  const settings = await readSettings();
  const view = await inbox.read().catch(() => null);
  if (view) {
    await paintBadge(view.count);
    if (settings.inboxNotifications) await notifyInbox(view.rows);
  }
  const home = await items.home({}).catch(() => null);
  if (home) {
    lastLive = home.live;
    const fresh = await calls.fresh(home.live);
    if (settings.callNotifications) for (const call of fresh) notifyCall(call);
  }
}

function actOnNotification(id: string) {
  const act = notificationAction(id);
  if (act && 'join' in act) void handlers.joinCall({ link: act.join });
  else if (act) void openTab(act.open);
  void chrome.notifications.clear(id);
}
chrome.notifications.onClicked.addListener(actOnNotification);
chrome.notifications.onButtonClicked.addListener((id) => actOnNotification(id));

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === POLL_ALARM) void poll();
});

// --- Shortcuts and the right-click menu -------------------------------------------------------------------------

chrome.commands.onCommand.addListener((command, tab) => void onCommand(command, tab));

async function onCommand(command: string, tab?: chrome.tabs.Tab) {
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
}

const MENU = {
  clip: 'clip-selection',
  ask: 'ask-selection',
  capture: 'capture-area',
  panel: 'open-side-panel',
} as const;

function buildMenus() {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: MENU.clip,
      title: 'Clip “%s” to liveworkspace',
      contexts: ['selection'],
    });
    chrome.contextMenus.create({
      id: MENU.ask,
      title: 'Ask AI about this',
      contexts: ['selection'],
    });
    chrome.contextMenus.create({
      id: MENU.capture,
      title: 'Capture part of this page',
      contexts: ['page', 'image'],
    });
    chrome.contextMenus.create({
      id: MENU.panel,
      title: 'Open the liveworkspace side panel',
      contexts: ['page'],
    });
  });
}

chrome.contextMenus.onClicked.addListener((info, tab) => void onMenu(info, tab));

async function onMenu(info: chrome.contextMenus.OnClickData, tab?: chrome.tabs.Tab) {
  if (tab?.id === undefined) return;
  if (info.menuItemId === MENU.clip)
    await showOverlay(tab.id, { overlay: 'clip', text: info.selectionText ?? '' });
  else if (info.menuItemId === MENU.ask)
    await showOverlay(tab.id, { overlay: 'ask', text: info.selectionText ?? '' });
  else if (info.menuItemId === MENU.capture) await showOverlay(tab.id, { overlay: 'capture' });
  else if (info.menuItemId === MENU.panel && tab.windowId !== undefined)
    await chrome.sidePanel.open({ windowId: tab.windowId });
}

/** The first-run page: Settings at #welcome (options/Welcome WELCOME_HASH). */
const WELCOME_PAGE = 'options/index.html#welcome';

// --- Start ---------------------------------------------------------------------------------------------------------

async function start() {
  buildMenus();
  await chrome.alarms.create(POLL_ALARM, { periodInMinutes: POLL_MINUTES, delayInMinutes: 0.05 });
  await chrome.sidePanel
    .setPanelBehavior?.({ openPanelOnActionClick: false })
    .catch(() => undefined);
  await syncLinks(await readSettings());
  await refreshBadge();
}

chrome.runtime.onInstalled.addListener((details) => {
  void start();
  // The first run only: set the look, the new tab and Live links before anything else (options/Welcome).
  if (details.reason === 'install')
    void chrome.tabs.create({ url: chrome.runtime.getURL(WELCOME_PAGE) });
});
chrome.runtime.onStartup.addListener(() => void start());
onSettings((settings) => void syncLinks(settings));
