// What the extension tells liveworkspace's own pages (extension.md "Talking to the sites"): Settings › Browser
// Extension sends `hello` to learn it is installed, then `get-settings` and `set-settings` to show and change the
// settings listed in EXTERNAL_SETTINGS. And every page that signs the person out says `signed-out`. The manifest's `externally_connectable` already keeps every other site out; the
// origin is checked again here, so a page the browser lets through by mistake still hears nothing.
import {
  checkSettingChange,
  isExtensionRequest,
  type ExtensionReply,
  type ExtensionSettingSchema,
  type ExtensionSettings,
  type ExtensionSettingValue,
} from '@liveworkspace/sites/extension';
import { hostPermissions } from '../manifest';
import { ENVIRONMENT, type Environment } from '../shared/env';
import { readSettings, writeSettings, type Settings } from '../shared/settings';

/** The origins the extension answers: the sites' own, in this build's environment. */
export const trustedOrigins = (environment: Environment = ENVIRONMENT): ReadonlySet<string> =>
  new Set(hostPermissions(environment).map((pattern) => pattern.replace(/\/\*$/, '')));

/**
 * The settings a liveworkspace page may read and change, and the only ones: plain on/off and look choices. Live links
 * is left out (turning it on asks the browser for every site, which only the extension's own page can do), and so is
 * everything that names the person's work (the space it shows, where captures last went, the new tab's arrangement).
 * The account and its token are not in these settings at all.
 */
export const EXTERNAL_SETTINGS = [
  {
    key: 'newTab',
    kind: 'toggle',
    label: 'Your Day on the New Tab',
    description:
      'A greeting, search, Jump Back In, live calls, cards due today and your Inbox. Off, the new tab is a plain search box.',
  },
  {
    key: 'callNotifications',
    kind: 'toggle',
    label: 'Call Notifications',
    description: 'When a call starts in an item or space you’re in, with Join.',
  },
  {
    key: 'inboxNotifications',
    kind: 'toggle',
    label: 'Inbox Notifications',
    description: 'New comments, mentions and cards assigned to you.',
  },
  {
    key: 'appearance',
    kind: 'choice',
    label: 'Look',
    description:
      'The extension’s popup, side panel and new tab: follow the browser, or light or dark.',
    options: [
      { id: 'system', label: 'System' },
      { id: 'light', label: 'Light' },
      { id: 'dark', label: 'Dark' },
    ],
  },
] as const satisfies readonly (ExtensionSettingSchema & { key: keyof Settings })[];

/** What the extension calls offer: `hello` names them, so an older copy (which names none) is never asked. */
export const FEATURES = ['settings'] as const;

/** The schema and the values of its keys alone: nothing else in the settings leaves the extension. */
export function settingsReply(settings: Settings): ExtensionSettings {
  const values: Record<string, ExtensionSettingValue> = {};
  for (const { key } of EXTERNAL_SETTINGS) values[key] = settings[key];
  return { type: 'settings', schema: EXTERNAL_SETTINGS, values };
}

type Sender = { origin?: string; url?: string };

const originOf = (sender: Sender): string | null => {
  if (sender.origin) return sender.origin;
  try {
    return sender.url ? new URL(sender.url).origin : null;
  } catch {
    return null;
  }
};

/** Where the settings are read and written: the synced store the extension's own pages use, so a change here acts at
 *  once and shows there. */
export type SettingsStore = {
  read: () => Promise<Settings>;
  write: (change: Partial<Settings>) => Promise<Settings>;
};

const SYNCED: SettingsStore = { read: readSettings, write: writeSettings };

/**
 * The `runtime.onMessageExternal` listener. `hello` and a refusal answer at once; reading and writing the settings
 * answer once the store has, and `signed-out` once `signedOut` has cleared what was the person's, so for those it returns true to hold the channel open, as the browser asks.
 */
export function serveExternal(
  version: string,
  trusted: ReadonlySet<string> = trustedOrigins(),
  store: SettingsStore = SYNCED,
  signedOut: () => Promise<void> = async () => undefined,
): (message: unknown, sender: Sender, respond: (reply: ExtensionReply) => void) => boolean {
  return (message, sender, respond) => {
    const origin = originOf(sender);
    if (!origin || !trusted.has(origin) || !isExtensionRequest(message)) return false;
    if (message.type === 'hello') {
      respond({ type: 'hello', version, features: FEATURES });
      return false;
    }
    const failed = () => respond({ type: 'error', reason: 'failed' });
    if (message.type === 'signed-out') {
      signedOut().then(() => respond({ type: 'signed-out' }), failed);
      return true;
    }
    if (message.type === 'get-settings') {
      store.read().then((settings) => respond(settingsReply(settings)), failed);
      return true;
    }
    const refused = checkSettingChange(EXTERNAL_SETTINGS, message.key, message.value);
    if (refused) {
      respond({ type: 'error', reason: refused });
      return false;
    }
    store
      .write({ [message.key]: message.value })
      .then((settings) => respond(settingsReply(settings)), failed);
    return true;
  };
}
