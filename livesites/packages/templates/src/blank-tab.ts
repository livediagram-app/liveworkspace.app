// The one tab a new site is made with, before its site is put on it: no element, one blank page, in the theme given.
// Shared by the MCP's create_site, the api's seeded tabs and its template door (docs/specs/015-api/mcp-server.md §4.3).
import { buildTab, stampTabKind, type Tab } from '@livesites/design';

export function buildBlankTab(tabId: string, name: string, themeId?: string): Tab {
  return stampTabKind({
    ...buildTab(tabId, name, [], 'preserve', themeId),
    templateChosen: true,
    opensIn: 'pages',
  });
}
