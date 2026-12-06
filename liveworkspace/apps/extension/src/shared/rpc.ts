// One request and answer between a surface (popup, side panel, new tab, options, a content script) and the
// background, which alone holds the token (extension.md "Sign-in"). A surface calls `rpc.<name>(arg)`; the
// background's handler of that name answers. Failures cross as an RpcError the caller can read.

export type RpcErrorCode = 'signed_out' | 'offline' | 'refused' | 'not_found' | 'failed';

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

/** The caller's side: each property is a call to the background's handler of that name. */
export function createClient<H extends HandlerMap>(
  send: (message: RpcMessage) => Promise<RpcAnswer | undefined> = (m) =>
    chrome.runtime.sendMessage(m),
): Client<H> {
  return new Proxy({} as Client<H>, {
    get: (_, name) => {
      if (typeof name !== 'string' || name === 'then') return undefined;
      return async (arg?: unknown) => {
        const answer = await send({ rpc: name, arg });
        if (!answer) throw new RpcError('failed', `No answer for ${name}`);
        if (answer.ok) return answer.value;
        throw new RpcError(answer.error.code, answer.error.message, answer.error.status);
      };
    },
  });
}

/** The background's side: answers each message naming a handler, and leaves every other message alone. */
export function serve(
  handlers: HandlerMap,
): (
  message: unknown,
  sender: chrome.runtime.MessageSender,
  reply: (answer: RpcAnswer) => void,
) => boolean {
  return (message, sender, reply) => {
    if (!isRpcMessage(message)) return false;
    const handler = Object.hasOwn(handlers, message.rpc) ? handlers[message.rpc] : undefined;
    if (!handler) {
      reply({ ok: false, error: { code: 'failed', message: `Unknown call ${message.rpc}` } });
      return false;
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
