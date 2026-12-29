// A site has one page tree in one tab (docs/specs/004-interface-design/site-editor.md "One site, one tab"), so no
// front door makes, splits, renames, files or deletes a tab: the words each answers a caller that still asks
// (docs/specs/015-api/mcp-server.md §4.3a, docs/specs/015-api/cli.md "One tab", docs/specs/024-agents/
// agent-changesets.md "One tab, one changeset"). One home, so the api, the MCP and the CLI say the same.

/** The api's refusal code for a new tab on a site that has its tab (409). */
export const ONE_TAB_ERROR = 'one_tab';

/** A new tab asked for: the api's changeset route, the MCP's add_tab. */
export const ONE_TAB_WORDS =
  'A livesites site has one page tree in one tab; add a page with change_pages instead.';

/** create_design asked for two or more tabs. */
export const ONE_TAB_CREATE_WORDS =
  'A livesites site has one page tree in one tab, so create_design makes one tab; add pages to it with change_pages instead.';

/** The tab folders asked to change: the MCP's change_tabs. */
export const NO_TAB_FOLDERS_WORDS =
  'A livesites site has one tab, so it has no tab folders to change; its pages are changed with change_pages.';

/**
 * The tools a site no longer has, by their own names (the one MCP names them for a site: `add_site_tab`,
 * `change_site_tabs`), each with the words a call to it is answered in: the livesites MCP's and the one MCP's.
 */
export const RETIRED_TAB_TOOLS: Readonly<Record<string, string>> = {
  add_tab: ONE_TAB_WORDS,
  change_tabs: NO_TAB_FOLDERS_WORDS,
};

/** A tab renamed or deleted on its own: rename_design's and delete_design's old `tabId`. */
export const NO_TAB_ON_ITS_OWN_WORDS =
  'A livesites site has one tab, so a tab is never renamed or deleted on its own; rename_design and delete_design take the site.';
