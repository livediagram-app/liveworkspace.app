// One request and answer between a surface (popup, side panel, new tab, options, a content script) and the
// background, which alone holds the token (extension.md "Sign-in"). A surface calls `rpc.<name>(arg)`; the
// background's handler of that name answers. Failures cross as an RpcError the caller can read, worded for a person:
// a call the background doesn't know means it is older than the page (extension.md "After an update"), and the
// extension restarts itself rather than showing the call's name.

export type RpcErrorCode =
  'signed_out' | 'offline' | 'refused' | 'not_found' | 'failed' | 'updating';

export class RpcError extends Error {
  readonly code: RpcErrorCode;
  readonly status?: number;
  constructor(code: RpcErrorCode, message: string, status?: number) {
    super(message);
    this.name = 'RpcError';
    this.code = code;
    this.status = status;
  }
}

export type RpcMessage = { rpc: string; arg: unknown };
export type RpcAnswer =
  | { ok: true; value: unknown }
  | { ok: false; error: { code: RpcErrorCode; message: string; status?: number } };

export type HandlerMap = Record<
  string,
  // oxlint-disable-next-line typescript/no-explicit-any -- a handler map's arguments vary per handler
  (arg: any, sender: chrome.runtime.MessageSender) => Promise<unknown>
>;

export type Client<H extends HandlerMap> = {
  [K in keyof H]: Parameters<H[K]>[0] extends undefined
    ? (arg?: Parameters<H[K]>[0]) => Promise<Awaited<ReturnType<H[K]>>>
    : (arg: Parameters<H[K]>[0]) => Promise<Awaited<ReturnType<H[K]>>>;
};

export const isRpcMessage = (m: unknown): m is RpcMessage =>
  typeof m === 'object' && m !== null && typeof (m as RpcMessage).rpc === 'string';

/** What a page says when the background didn't answer at all. */
export const NO_ANSWER = 'liveworkspace didn’t answer. Try again in a moment.';
/** What a content script says once the extension under it was updated or reloaded. */
export const RELOAD_PAGE = 'liveworkspace was updated. Reload this page to use it here again.';
/** What a page says when the background restarts itself to load the newest copy. */
export const UPDATING =
  'liveworkspace was just updated and is restarting. Open it again and try once more.';
/** What a page says when the background is older than the page and restarted itself lately already. */
export const RELOAD_EXTENSION =
  'liveworkspace needs a restart. Reload it from your browser’s Extensions page, then try again.';
/** The wait before a call that found nothing listening is sent once more. */
export const RESEND_MS = 250;

const asleep = (error: unknown) => String(error).includes('Receiving end does not exist');
const invalidated = (error: unknown) => String(error).includes('Extension context invalidated');
/** How a background from before this file answered a call it had no handler for. */
const LEGACY_UNKNOWN = /^Unknown call /;

export type ClientOptions = {
  /** The wait before a resend; a test passes its own. */
  wait?: (ms: number) => Promise<void>;
  /** A background from before "After an update" answers an unknown call with its name and restarts nothing: the
   *  page restarts the extension itself (ui/rpc.ts), under the same hourly guard. */
  onStale?: OnUnknown;
};

const held: OnUnknown = async () => 'held';

/** The caller's side: each property is a call to the background's handler of that name. */
export function createClient<H extends HandlerMap>(
  send: (message: RpcMessage) => Promise<RpcAnswer | undefined> = (m) =>
    chrome.runtime.sendMessage(m),
  options: ClientOptions = {},
): Client<H> {
  const wait = options.wait ?? ((ms) => new Promise<void>((done) => setTimeout(done, ms)));
  const onStale = options.onStale ?? held;
  // Nothing listening means the background was starting or restarting: the call never arrived, so sending it once
  // more can't run it twice.
  const deliver = async (message: RpcMessage) => {
    try {
      return await send(message);
    } catch (error) {
      if (!asleep(error)) throw error;
      await wait(RESEND_MS);
      return send(message);
    }
  };
  return new Proxy({} as Client<H>, {
    get: (_, name) => {
      if (typeof name !== 'string' || name === 'then') return undefined;
      return async (arg?: unknown) => {
        let answer: RpcAnswer | undefined;
        try {
          answer = await deliver({ rpc: name, arg });
        } catch (error) {
          if (invalidated(error)) throw new RpcError('updating', RELOAD_PAGE);
          throw new RpcError('failed', NO_ANSWER);
        }
        if (!answer) throw new RpcError('failed', NO_ANSWER);
        if (answer.ok) return answer.value;
        const { error } = answer;
        if (error.code === 'failed' && LEGACY_UNKNOWN.test(error.message)) {
          const step = await onStale(name).catch(() => 'held' as const);
          throw step === 'restarting'
            ? new RpcError('updating', UPDATING)
            : new RpcError('failed', RELOAD_EXTENSION);
        }
        throw new RpcError(error.code, error.message, error.status);
      };
    },
  });
}

/** A failure in words for a person: sign in, check the connection, or the failure's own message, else `fallback`. */
export function failureText(error: unknown, fallback: string): string {
  if (error instanceof RpcError && error.code === 'signed_out')
    return 'Sign in to liveworkspace first.';
  if (error instanceof RpcError && error.code === 'offline')
    return 'You look to be offline. Try again in a moment.';
  return error instanceof Error && error.message ? error.message : fallback;
}

/** What the background does with a call it has no handler for: `restarting` when it restarts itself to load the
 *  newest copy, `held` when it already did so lately and won't again. */
export type OnUnknown = (name: string) => Promise<'restarting' | 'held'>;

/** The background's side: answers each message naming a handler, and leaves every other message alone. */
export function serve(
  handlers: HandlerMap,
  options: { onUnknown?: OnUnknown } = {},
): (
  message: unknown,
  sender: chrome.runtime.MessageSender,
  reply: (answer: RpcAnswer) => void,
) => boolean {
  const onUnknown = options.onUnknown ?? held;
  return (message, sender, reply) => {
    if (!isRpcMessage(message)) return false;
    const handler = Object.hasOwn(handlers, message.rpc) ? handlers[message.rpc] : undefined;
    if (!handler) {
      // The call's name is for the console, never the person.
      console.warn(`[rpc] no handler for ${message.rpc}: the page is newer than the background`);
      onUnknown(message.rpc).then(
        (step) =>
          reply({
            ok: false,
            error:
              step === 'restarting'
                ? { code: 'updating', message: UPDATING }
                : { code: 'failed', message: RELOAD_EXTENSION },
          }),
        () => reply({ ok: false, error: { code: 'failed', message: RELOAD_EXTENSION } }),
      );
      return true;
    }
    handler(message.arg, sender).then(
      (value) => reply({ ok: true, value }),
      (error: unknown) => reply({ ok: false, error: toWire(error) }),
    );
    return true;
  };
}

function toWire(error: unknown): { code: RpcErrorCode; message: string; status?: number } {
  if (error instanceof RpcError)
    return { code: error.code, message: error.message, status: error.status };
  if (error instanceof TypeError) return { code: 'offline', message: error.message };
  return { code: 'failed', message: error instanceof Error ? error.message : String(error) };
}
