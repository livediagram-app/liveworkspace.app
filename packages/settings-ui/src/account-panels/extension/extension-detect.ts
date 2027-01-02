// Whether the extension is installed in this browser, and its settings (liveworkspace/docs/specs/024-extension/
// extension.md "Talking to the sites"), for Settings › Browser Extension. The page sends the extension `hello`; it
// answers only the sites' own origins, naming what else it can be asked (`features`). Nothing here asks the person
// anything, logs an error or waits for long: no extension, no answer, or a slow one all read as "not installed", and a
// settings call that gets no good answer reads as null.
import {
  askExtension,
  helloHas,
  readSettingsReply,
  type AskExtensionOptions,
  type ExtensionHello,
  type ExtensionRequest,
  type ExtensionSettings,
  type ExtensionSettingValue,
} from '@liveworkspace/sites/extension';

/** Installed, at `version`; `settings` when this copy can show and change its settings from the page. */
export type ExtensionPresence =
  { installed: true; version: string; settings: boolean } | { installed: false };

export { canAskExtension, pageRuntime, type PageRuntime } from '@liveworkspace/sites/extension';

/** How long to wait for the answer: the extension answers in a few milliseconds. */
export const DETECT_TIMEOUT_MS = 1500;

export type AskOptions = AskExtensionOptions;

const ask = (
  request: ExtensionRequest,
  { timeoutMs = DETECT_TIMEOUT_MS, ...options }: AskOptions,
): Promise<unknown> => askExtension(request, timeoutMs, options);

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
