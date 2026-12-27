// A request whose signal is sure to reach it. Node's Request follows its signal weakly: with nothing else holding the
// request it is collected while it waits, its timeout with it, and a host that never answers is waited on for ever. A
// listener on the signal holds it instead, until the signal ends it or `release` says it is over. Browsers and Workers
// need no such help.
export function heldRequest(
  input: Request | string,
  init: RequestInit & { signal: AbortSignal },
): { request: Request; release: () => void } {
  const request = new Request(input, init);
  const hold = () => void request;
  init.signal.addEventListener('abort', hold, { once: true });
  return { request, release: () => init.signal.removeEventListener('abort', hold) };
}
