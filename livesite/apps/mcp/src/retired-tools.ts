// The tab tools a site no longer has (docs/specs/015-api/mcp-server.md §4.3a "No add_tab or change_tabs"): a site has
// one page tree in one tab, so nothing makes, splits, renames, files or deletes a tab. A client that still asks (a
// cached tool list, an old prompt) is refused as a tool error in words that say why and what to call instead, never
// the SDK's bare "Tool add_tab not found", and never after anything ran.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  NO_TAB_FOLDERS_WORDS,
  NO_TAB_ON_ITS_OWN_WORDS,
  ONE_TAB_CREATE_WORDS,
  ONE_TAB_WORDS,
} from '@livesite/api-schema';

/** The tools a site no longer has, each with the words a call to it is answered in. */
export const RETIRED_TOOLS: Readonly<Record<string, string>> = {
  add_tab: ONE_TAB_WORDS,
  change_tabs: NO_TAB_FOLDERS_WORDS,
};

type Args = Record<string, unknown>;
const isArgs = (value: unknown): value is Args =>
  !!value && typeof value === 'object' && !Array.isArray(value);

/** What a tool that is still here no longer takes: the refusal for a call that asks it, or null. */
export function retiredArgumentRefusal(name: string, args: unknown): string | null {
  if (!isArgs(args)) return null;
  if ((name === 'rename_design' || name === 'delete_design') && args['tabId'] !== undefined)
    return NO_TAB_ON_ITS_OWN_WORDS;
  if (name === 'create_design' && Array.isArray(args['tabs']) && args['tabs'].length > 1)
    return ONE_TAB_CREATE_WORDS;
  return null;
}

const refusal = (text: string) => ({ content: [{ type: 'text' as const, text }], isError: true });

type Handler = (request: { params?: { name?: unknown } }, extra: unknown) => Promise<unknown>;
type InputCheck = (tool: unknown, args: unknown, name: string) => Promise<unknown>;

/**
 * Refuse, on this server, a call to a tool a site no longer has and a call that asks a tool for what it no longer
 * takes. Call it after `refuseUnknownKeys`, so its words come before the unknown-argument check's.
 */
export function refuseRetiredTools(server: McpServer): void {
  // A removed tool has no registration for the SDK to find, so its call is answered before the SDK looks.
  const handlers = (server.server as unknown as { _requestHandlers?: Map<string, Handler> })
    ._requestHandlers;
  const call = handlers?.get('tools/call');
  if (handlers && call)
    handlers.set('tools/call', async (request, extra) => {
      const name = request.params?.name;
      if (typeof name === 'string' && Object.hasOwn(RETIRED_TOOLS, name))
        return refusal(RETIRED_TOOLS[name]!);
      return call(request, extra);
    });
  // An argument a tool no longer takes is refused before the input check, which would only say it is unknown.
  const target = server as unknown as { validateToolInput?: InputCheck };
  const check = target.validateToolInput;
  if (typeof check !== 'function') return;
  target.validateToolInput = function (tool, args, name) {
    const refused = retiredArgumentRefusal(name, args);
    if (refused) return Promise.reject(new Error(refused));
    return check.call(this, tool, args, name);
  };
}
