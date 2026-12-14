// The page's first session ask, sent before the editor's code loads (docs/specs/014-identity/auth-and-guest-access.md
// "Sign-in is always on"): on a document's address with the signed-in hint, app/pre-hydration-scripts.ts
// TOKEN_ASK_BOOT_SCRIPT posts to /api/auth/token as the page starts and leaves the response's promise on
// `window.__ldiaToken`. The accounts bridge adopts it as its first ask, so the round trip a signed-in warm open waits
// on runs while the code downloads and boots, and the page still makes one session request.

/** The window global the boot script leaves the early ask on. */
export const TOKEN_ASK_BOOT_GLOBAL = '__ldiaToken';

type Holder = Partial<Record<typeof TOKEN_ASK_BOOT_GLOBAL, Promise<Response>>>;

const aborted = () => new DOMException('The ask was aborted', 'AbortError');

/** The boot script's ask, taken once: a fetch that answers with its response whatever it is asked, for askToken's
 *  first call (which keeps its own time limit through the signal). Null when the script asked nothing, or when an
 *  earlier call took it, so every later ask is a request of its own. */
export function takeEarlyTokenAsk(holder: Holder = globalThis as Holder): typeof fetch | null {
  const early = holder[TOKEN_ASK_BOOT_GLOBAL];
  if (!early) return null;
  delete holder[TOKEN_ASK_BOOT_GLOBAL];
  return (_input, init) =>
    new Promise<Response>((resolve, reject) => {
      const signal = init?.signal;
      if (signal?.aborted) return reject(aborted());
      signal?.addEventListener('abort', () => reject(aborted()), { once: true });
      early.then(resolve, reject);
    });
}
