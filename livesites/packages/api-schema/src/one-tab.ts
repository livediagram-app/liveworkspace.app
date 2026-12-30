// A site has one page tree in one tab (docs/specs/004-interface-design/site-editor.md "One site, one tab"), and it is
// made of pages and sections, never of drawn elements (docs/specs/024-agents/site-for-agents.md "No drawn elements").
// So no front door makes, splits, renames, files or deletes a tab, and none draws on one: the words each answers a
// caller that still asks (docs/specs/015-api/mcp-server.md §4.3a, docs/specs/015-api/cli.md "One tab"). One home, so
// the api, the MCP and the CLI say the same.

/** A new tab asked for: the MCP's add_tab. */
export const ONE_TAB_WORDS =
  'A livesites site has one page tree in one tab; add a page with change_site instead.';

/** create_site asked for two or more tabs. */
export const ONE_TAB_CREATE_WORDS =
  'A livesites site has one page tree in one tab, so create_site makes one tab; add pages to it with change_site instead.';

/** The tab folders asked to change: the MCP's change_tabs. */
export const NO_TAB_FOLDERS_WORDS =
  'A livesites site has one tab, so it has no tab folders to change; its pages are changed with change_site.';

/** A tab renamed or deleted on its own: rename_site's and delete_site's old `tabId`. */
export const NO_TAB_ON_ITS_OWN_WORDS =
  'A livesites site has one tab, so a tab is never renamed or deleted on its own; rename_site and delete_site take the site.';

/** The api's refusal code for a request to draw or change elements, or to read a view of them (400). */
export const ELEMENTS_RETIRED_ERROR = 'elements_retired';

/** Elements asked to be drawn or changed: update_site, and the api's changeset route. */
export const NO_ELEMENTS_WORDS =
  'A livesites site is made of pages and sections, not drawn elements; change it with change_site instead (read_site view "site" lists what is there).';

/** create_site, or a create over the api, given elements to draw. */
export const NO_ELEMENTS_CREATE_WORDS =
  'A livesites site is made of pages and sections, so it is never made from elements; make it with a template or blank, then change it with change_site.';

/** Wireframe pages asked for: change_pages, and the api's pages route. */
export const NO_WIREFRAME_PAGES_WORDS =
  'A livesites site no longer has wireframe pages; add, move and remove its own pages with change_site instead.';

/** Element components asked for: change_components, and a token's write to the components route. */
export const NO_ELEMENT_COMPONENTS_WORDS =
  'A livesites site no longer has components made of elements; change its sections with change_site instead.';

/**
 * The tools a site no longer has, by their own names (the one MCP names them for a site: `add_site_tab`,
 * `change_site_pages`), each with the words a call to it is answered in: the livesites MCP's and the one MCP's.
 */
export const RETIRED_SITE_TOOLS: Readonly<Record<string, string>> = {
  add_tab: ONE_TAB_WORDS,
  change_tabs: NO_TAB_FOLDERS_WORDS,
  update_site: NO_ELEMENTS_WORDS,
  change_pages: NO_WIREFRAME_PAGES_WORDS,
  change_components: NO_ELEMENT_COMPONENTS_WORDS,
};
