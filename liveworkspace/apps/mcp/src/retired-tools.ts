// A tool an app no longer has, asked for by a client that still knows it (a cached tool list, an old prompt): answered in
// the app's own words for why and what to call instead, never "No tool named". livesites's site has one tab
// (livesites/docs/specs/004-interface-design/site-editor.md "One site, one tab") and no drawn elements
// (livesites/docs/specs/024-agents/site-for-agents.md "No drawn elements"), so `add_site_tab`, `change_site_tabs`,
// `update_site`, `change_site_pages` and `change_site_components` are refused as the livesites MCP refuses its own
// names for them (apps/mcp retired-tools.ts).
import { RETIRED_SITE_TOOLS } from '@livesites/api-schema';
import type { ToolResult } from './app-client';
import type { AppSpec } from './apps';
import { renameTool, type AppCatalogue } from './catalogue';

/** The words a call to `name` (the one MCP's name or the app's own) is refused in, or null when it is no retired tool. */
export function retiredToolWords(spec: AppSpec, name: string): string | null {
  if (spec.app !== 'livesites') return null;
  for (const [own, words] of Object.entries(RETIRED_SITE_TOOLS))
    if (name === own || name === renameTool(spec, own)) return words;
  return null;
}

/** The refusal for a call to a retired tool of any allowed app, in this server's tool names, or null. */
export async function retiredToolRefusal(
  allowed: readonly AppSpec[],
  catalogue: (spec: AppSpec) => Promise<AppCatalogue>,
  name: string,
): Promise<ToolResult | null> {
  for (const spec of allowed) {
    const words = retiredToolWords(spec, name);
    if (!words) continue;
    // The words name the app's own tools (change_site): said as this server names them.
    const rewrite = await catalogue(spec)
      .then((c) => c.rewrite)
      .catch(() => null);
    return {
      content: [{ type: 'text', text: rewrite ? rewrite(words) : words }],
      isError: true,
    };
  }
  return null;
}
