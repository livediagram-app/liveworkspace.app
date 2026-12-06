// Whether an app's editor will load in the panel's frame (extension.md "Side panel" "The item, live"): its page's own
// headers say so. `X-Frame-Options`, or a `frame-ancestors` that leaves out this extension, refuses the frame, and the
// panel shows the item's preview instead. Asked once per app origin: every item of an app shares one editor page.
import { appOfHost } from '../shared/apps';

const asked = new Map<string, Promise<boolean>>();

/** Whether a page's response headers let `self` (this extension's origin) frame it. `ownSite`: one of our sites,
 *  whose `X-Frame-Options` the background lifts for the extension's own frames (background/frames.ts). */
export function headersAllowFraming(headers: Headers, self: string, ownSite = false): boolean {
  if (headers.get('x-frame-options') && !ownSite) return false;
  const csp = headers.get('content-security-policy') ?? '';
  const ancestors = /(?:^|;)\s*frame-ancestors\s+([^;]*)/i.exec(csp)?.[1]?.trim();
  if (!ancestors) return true;
  const sources = ancestors.split(/\s+/);
  if (sources.includes("'none'")) return false;
  return sources.some(
    (s) => s === '*' || s === self || s === 'chrome-extension:' || s === `${self}/`,
  );
}

export function canFrame(
  url: string,
  doFetch: typeof fetch = (i, o) => fetch(i, o),
): Promise<boolean> {
  let origin: string;
  try {
    origin = new URL(url).origin;
  } catch {
    return Promise.resolve(false);
  }
  const held = asked.get(origin);
  if (held) return held;
  const self = chrome.runtime.getURL('').replace(/\/$/, '');
  const answer = doFetch(url, { credentials: 'omit', redirect: 'follow' })
    .then((res) => {
      void res.body?.cancel().catch(() => undefined);
      return headersAllowFraming(res.headers, self, appOfHost(new URL(url).host) !== null);
    })
    .catch(() => false);
  asked.set(origin, answer);
  return answer;
}

/** Forgets what was asked (tests). */
export const forgetFraming = () => asked.clear();
