// oxlint-disable-next-line typescript/triple-slash-reference -- an ambient module declaration has nothing to import; the reference makes every Worker compiling this module see it
/// <reference path="./async-hooks.d.ts" />
// The share link a tool call came through (liveworkspace/docs/specs/021-mcp/mcp.md "Items shared with the person"): its
// code goes with every api call that tool makes, as the editor sends it, so the api opens the item at the link's own
// level. Carried in AsyncLocalStorage, as the running tool is (tool-scope.ts), since one isolate runs calls at once.
import { AsyncLocalStorage } from 'node:async_hooks';

const scope = new AsyncLocalStorage<string>();

/** Runs `fn` with this share link's code on every api call below it. */
export function runThroughShare<T>(code: string, fn: () => T): T {
  return scope.run(code, fn);
}

/** The header that carries the running call's share code; none outside one. */
export function shareHeaders(): Record<string, string> {
  const code = scope.getStore();
  return code ? { 'X-Share-Code': code } : {};
}
