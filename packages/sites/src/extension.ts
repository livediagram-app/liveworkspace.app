// The browser extension as the sites see it (liveworkspace/docs/specs/024-extension/extension.md "Talking to the
// sites"): its one Chrome Web Store listing, and the messages a liveworkspace page may send it. One place, so Settings ›
// Browser Extension, the site's Web Extension page, the help article and the extension itself never drift.

/** The extension's Chrome Web Store item, as `extension-release.yml` publishes it (CHROME_WEB_STORE_ITEM_ID). */
export const EXTENSION_ID = 'jhnhcjjhkmbhmhohchecjanabjnkaagm';

/** Its Chrome Web Store listing. Edge, Brave and the other Chromium browsers install from it too. */
export const EXTENSION_STORE_URL = `https://chromewebstore.google.com/detail/liveworkspace/${EXTENSION_ID}`;

/**
 * What a liveworkspace page may ask the extension through `chrome.runtime.sendMessage(EXTENSION_ID, request)`. The
 * extension answers only the sites' own origins (its manifest's `externally_connectable`), and each request names its
 * kind, so a later one (reading or changing the extension's settings) is one more member of this union.
 */
export type ExtensionRequest = { type: 'hello' };

/** Its answer to `hello`: it is installed in this browser, at this version. */
export type ExtensionHello = { type: 'hello'; version: string };

export type ExtensionReply = ExtensionHello;

/** Whether a message from a page is one the extension knows. */
export const isExtensionRequest = (message: unknown): message is ExtensionRequest =>
  typeof message === 'object' &&
  message !== null &&
  (message as { type?: unknown }).type === 'hello';
