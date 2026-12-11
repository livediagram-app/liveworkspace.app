// Whether the extension is installed in this browser, and its settings (liveworkspace/docs/specs/024-extension/
// extension.md "Talking to the sites"), for Settings › Browser Extension. The page sends the extension `hello`; it
// answers only the sites' own origins, naming what else it can be asked (`features`). Nothing here asks the person
// anything, logs an error or waits for long: no extension, no answer, or a slow one all read as "not installed", and a
// settings call that gets no good answer reads as null.
import {
  EXTENSION_ID,
  helloHas,
  readSettingsReply,
  type ExtensionHello,
  type ExtensionRequest,
  type ExtensionSettings,
  type ExtensionSettingValue,
} from '@liveworkspace/sites/extension';

/** Installed, at `version`; `settings` when this copy can show and change its settings from the page. */
export type ExtensionPresence =
  { installed: true; version: string; settings: boolean } | { installed: false };

/** The part of `chrome.runtime` a web page has when an installed extension lists its origin. */
export type PageRuntime = {
  sendMessage?: (id: string, message: unknown, callback: (reply: unknown) => void) => void;
  lastError?: unknown;
};

/** How long to wait for the answer: the extension answers in a few milliseconds. */
export const DETECT_TIMEOUT_MS = 1500;

/** The page's `chrome.runtime`, which the browser defines only when some installed extension may be messaged. */
export const pageRuntime = (): PageRuntime | undefined =>
  (globalThis as { chrome?: { runtime?: PageRuntime } }).chrome?.runtime;

/** Whether a `hello` could be sent at all: false means it is certainly not installed (or not a Chromium browser). */
export const canAskExtension = (runtime: PageRuntime | undefined = pageRuntime()) =>
  typeof runtime?.sendMessage === 'function';

export type AskOptions = { runtime?: PageRuntime; id?: string; timeoutMs?: number };

/** Sends one request and resolves with the answer, or undefined for no extension, a browser error, a throw or no
 *  answer in time. Never rejects. */
function ask(
  request: ExtensionRequest,
  { runtime = pageRuntime(), id = EXTENSION_ID, timeoutMs = DETECT_TIMEOUT_MS }: AskOptions,
): Promise<unknown> {
  return new Promise((resolve) => {
    if (!canAskExtension(runtime)) return resolve(undefined);
    let settled = false;
    const finish = (reply: unknown) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(reply);
    };
    const timer = setTimeout(() => finish(undefined), timeoutMs);
    try {
      runtime!.sendMessage!(id, request, (reply) => {
        // Read, so the browser logs no "Unchecked runtime.lastError" when the extension isn't there.
        const failed = Boolean(runtime!.lastError);
        finish(failed ? undefined : reply);
      });
    } catch {
      finish(undefined);
    }
  });
}

const isHello = (reply: unknown): reply is ExtensionHello =>
  typeof reply === 'object' &&
  reply !== null &&
  (reply as { type?: unknown }).type === 'hello' &&
  typeof (reply as { version?: unknown }).version === 'string';

export async function detectExtension(options: AskOptions = {}): Promise<ExtensionPresence> {
  const reply = await ask({ type: 'hello' }, options);
  return isHello(reply)
    ? { installed: true, version: reply.version, settings: helloHas(reply, 'settings') }
    : { installed: false };
}

/** The settings the extension lets a page change, and their values; null when it gives no good answer. */
export async function readExtensionSettings(
  options: AskOptions = {},
): Promise<ExtensionSettings | null> {
  return readSettingsReply(await ask({ type: 'get-settings' }, options));
}

/** Changes one setting: the settings as they now are, or null when the extension refused it or didn't answer. */
export async function changeExtensionSetting(
  key: string,
  value: ExtensionSettingValue,
  options: AskOptions = {},
): Promise<ExtensionSettings | null> {
  return readSettingsReply(await ask({ type: 'set-settings', key, value }, options));
}

/** Which browser this is, for the panel's words: the store's listing installs in Chrome and the other Chromium
 *  browsers on a computer; Edge asks first to allow other stores; anything else (Firefox, Safari, a phone) can't. */
export type BrowserKind = 'chromium' | 'edge' | 'unsupported';

export function browserKind(
  userAgent: string = typeof navigator === 'undefined' ? '' : navigator.userAgent,
): BrowserKind {
  const ua = userAgent.toLowerCase();
  if (['android', 'iphone', 'ipad', 'mobile'].some((w) => ua.includes(w))) return 'unsupported';
  if (ua.includes('edg/')) return 'edge';
  if (ua.includes('firefox/')) return 'unsupported';
  if (ua.includes('chrome/') || ua.includes('chromium/')) return 'chromium';
  return 'unsupported';
}
