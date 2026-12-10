// Whether the extension is installed in this browser (liveworkspace/docs/specs/024-extension/extension.md "Talking to
// the sites"), for Settings › Browser Extension. The page sends the extension `hello`; it answers only the sites' own
// origins. Nothing here asks the person anything, logs an error or waits for long: no extension, no answer, or a slow
// one all read as "not installed".
import { EXTENSION_ID, type ExtensionReply } from '@liveworkspace/sites/extension';

export type ExtensionPresence = { installed: true; version: string } | { installed: false };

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

const isHello = (reply: unknown): reply is ExtensionReply =>
  typeof reply === 'object' &&
  reply !== null &&
  (reply as { type?: unknown }).type === 'hello' &&
  typeof (reply as { version?: unknown }).version === 'string';

export function detectExtension({
  runtime = pageRuntime(),
  id = EXTENSION_ID,
  timeoutMs = DETECT_TIMEOUT_MS,
}: { runtime?: PageRuntime; id?: string; timeoutMs?: number } = {}): Promise<ExtensionPresence> {
  return new Promise((resolve) => {
    if (!canAskExtension(runtime)) return resolve({ installed: false });
    let settled = false;
    const finish = (presence: ExtensionPresence) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(presence);
    };
    const timer = setTimeout(() => finish({ installed: false }), timeoutMs);
    try {
      runtime!.sendMessage!(id, { type: 'hello' }, (reply) => {
        // Read, so the browser logs no "Unchecked runtime.lastError" when the extension isn't there.
        const failed = Boolean(runtime!.lastError);
        finish(
          !failed && isHello(reply)
            ? { installed: true, version: reply.version }
            : { installed: false },
        );
      });
    } catch {
      finish({ installed: false });
    }
  });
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
