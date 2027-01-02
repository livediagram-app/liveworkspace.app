// The browser extension as the sites see it (liveworkspace/docs/specs/024-extension/extension.md "Talking to the
// sites"): its one Chrome Web Store listing, and the messages a liveworkspace page may send it. One place, so Settings ›
// Browser Extension, the site's Web Extension page, the help article and the extension itself never drift.

import { cutText } from '@liveworkspace/model-core/text-cut';

/** The extension's Chrome Web Store item, as `extension-release.yml` publishes it (CHROME_WEB_STORE_ITEM_ID). */
export const EXTENSION_ID = 'jhnhcjjhkmbhmhohchecjanabjnkaagm';

/** Its Chrome Web Store listing. Edge, Brave and the other Chromium browsers install from it too. */
export const EXTENSION_STORE_URL = `https://chromewebstore.google.com/detail/liveworkspace/${EXTENSION_ID}`;

/** What an installed copy can be asked beyond `hello`, named in its answer: an older copy names none. */
export type ExtensionFeature = 'settings';

/** One option of a pick-one setting. */
export type ExtensionSettingOption = { id: string; label: string };

/** A setting a liveworkspace page may show and change, as the extension describes it: the panel draws its row from
 *  this alone. */
export type ExtensionSettingSchema =
  | { key: string; kind: 'toggle'; label: string; description: string }
  | {
      key: string;
      kind: 'choice';
      label: string;
      description: string;
      options: readonly ExtensionSettingOption[];
    };

export type ExtensionSettingValue = boolean | string;

/**
 * What a liveworkspace page may ask the extension through `chrome.runtime.sendMessage(EXTENSION_ID, request)`. The
 * extension answers only the sites' own origins (its manifest's `externally_connectable`, and again in its handler).
 */
export type ExtensionRequest =
  | { type: 'hello' }
  | { type: 'get-settings' }
  | { type: 'set-settings'; key: string; value: unknown }
  | { type: 'signed-out' };

/** Its answer to `hello`: it is installed in this browser, at this version, and can answer `features`. */
export type ExtensionHello = { type: 'hello'; version: string; features?: readonly string[] };

/** Its answer to `get-settings` and to a `set-settings` it took: the settings a page may change, and their values. */
export type ExtensionSettings = {
  type: 'settings';
  schema: readonly ExtensionSettingSchema[];
  values: Record<string, ExtensionSettingValue>;
};

/** Why it refused a `set-settings`: a key outside its schema, or a value that setting can't take. */
export type ExtensionRefusal = {
  type: 'error';
  reason: 'unknown-setting' | 'bad-value' | 'failed';
};

/** Its answer to `signed-out`: everything it kept for the person is gone. */
export type ExtensionSignedOut = { type: 'signed-out' };

export type ExtensionReply =
  ExtensionHello | ExtensionSettings | ExtensionRefusal | ExtensionSignedOut;

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Whether a message from a page is one the extension knows. */
export const isExtensionRequest = (message: unknown): message is ExtensionRequest => {
  if (!isObject(message)) return false;
  if (message.type === 'hello' || message.type === 'get-settings' || message.type === 'signed-out')
    return true;
  return message.type === 'set-settings' && typeof message.key === 'string' && 'value' in message;
};

/** Whether `value` is one `setting` can take: `true` or `false` for a toggle, one of its option ids for a choice. */
export const isSettingValue = (setting: ExtensionSettingSchema, value: unknown): boolean =>
  setting.kind === 'toggle'
    ? typeof value === 'boolean'
    : typeof value === 'string' && setting.options.some((option) => option.id === value);

/** Checks a `set-settings` against the schema: null when it may be written, or why not. Keys are matched against the
 *  schema's own list, so `__proto__` or any other name outside it is refused. */
export function checkSettingChange(
  schema: readonly ExtensionSettingSchema[],
  key: string,
  value: unknown,
): ExtensionRefusal['reason'] | null {
  const setting = schema.find((s) => s.key === key);
  if (!setting) return 'unknown-setting';
  return isSettingValue(setting, value) ? null : 'bad-value';
}

/** The longest text a schema may carry, and the most settings: anything past them reads as malformed. */
const MAX_TEXT = 400;
const MAX_SETTINGS = 50;

const isText = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= MAX_TEXT;

function readSetting(raw: unknown): ExtensionSettingSchema | null {
  if (
    !isObject(raw) ||
    !isText(raw.key) ||
    !isText(raw.label) ||
    typeof raw.description !== 'string'
  )
    return null;
  const base = { key: raw.key, label: raw.label, description: cutText(raw.description, MAX_TEXT) };
  if (raw.kind === 'toggle') return { ...base, kind: 'toggle' };
  if (raw.kind !== 'choice' || !Array.isArray(raw.options) || raw.options.length === 0) return null;
  const options = raw.options.filter(
    (o): o is ExtensionSettingOption => isObject(o) && isText(o.id) && isText(o.label),
  );
  if (options.length !== raw.options.length) return null;
  return { ...base, kind: 'choice', options: options.map(({ id, label }) => ({ id, label })) };
}

/**
 * A page's reading of a `settings` answer: the settings it can draw, each with a value its kind allows, or null when
 * the answer isn't one. A setting it can't read (an unknown kind from a later extension, a missing or odd value, a
 * repeated key) is left out rather than failing the rest.
 */
export function readSettingsReply(reply: unknown): ExtensionSettings | null {
  if (!isObject(reply) || reply.type !== 'settings') return null;
  if (!Array.isArray(reply.schema) || !isObject(reply.values)) return null;
  const values = reply.values;
  const schema: ExtensionSettingSchema[] = [];
  const kept: Record<string, ExtensionSettingValue> = {};
  for (const raw of reply.schema.slice(0, MAX_SETTINGS)) {
    const setting = readSetting(raw);
    if (!setting || Object.hasOwn(kept, setting.key) || !Object.hasOwn(values, setting.key))
      continue;
    const value = values[setting.key];
    if (!isSettingValue(setting, value)) continue;
    schema.push(setting);
    kept[setting.key] = value as ExtensionSettingValue;
  }
  return { type: 'settings', schema, values: kept };
}

/** Whether a `hello` answer says the copy can be asked `feature`. */
export const helloHas = (reply: ExtensionHello, feature: ExtensionFeature): boolean =>
  Array.isArray(reply.features) && reply.features.includes(feature);

// ---------- A page's side ------------------------------------------------------------------------------------

/** The part of `chrome.runtime` a web page has when an installed extension lists its origin. */
export type PageRuntime = {
  sendMessage?: (id: string, message: unknown, callback: (reply: unknown) => void) => void;
  lastError?: unknown;
};

/** The page's `chrome.runtime`, which the browser defines only when some installed extension may be messaged. */
export const pageRuntime = (): PageRuntime | undefined =>
  (globalThis as { chrome?: { runtime?: PageRuntime } }).chrome?.runtime;

/** Whether the extension could be asked at all: false means it is certainly not installed (or not a Chromium
 *  browser). */
export const canAskExtension = (runtime: PageRuntime | undefined = pageRuntime()) =>
  typeof runtime?.sendMessage === 'function';

export type AskExtensionOptions = { runtime?: PageRuntime; id?: string; timeoutMs?: number };

/** Sends the extension one request and resolves with the answer, or undefined for no extension, a browser error, a
 *  throw or no answer in time. Never rejects. */
export function askExtension(
  request: ExtensionRequest,
  timeoutMs: number,
  { runtime = pageRuntime(), id = EXTENSION_ID }: Omit<AskExtensionOptions, 'timeoutMs'> = {},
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

/** How long a sign-out waits on the extension before the page goes on: it answers in a few milliseconds, or in some
 *  hundreds when the browser has to start it. */
export const SIGNED_OUT_TIMEOUT_MS = 1_000;

/** Tells the extension the person signed out of liveworkspace in this browser, so it clears what it keeps for them at
 *  once. Waits for its answer, as the page is usually about to leave; at once where there is none. Never rejects. */
export async function tellExtensionSignedOut({
  timeoutMs = SIGNED_OUT_TIMEOUT_MS,
  ...options
}: AskExtensionOptions = {}): Promise<void> {
  await askExtension({ type: 'signed-out' }, timeoutMs, options);
}
