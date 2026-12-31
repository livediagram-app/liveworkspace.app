// The server instructions (docs/specs/015-api/mcp-server.md §4.5): the essentials for clients that load no more than
// this, phrased as facts about the server, never as rules for the calling model (§4.15).
export const SERVER_INSTRUCTIONS = `Tools to find, view, create, change, publish, share, rename, archive and unarchive, delete (to the Trash) and restore the user's livesites sites. A site is one website, shown at three breakpoints (Desktop, Tablet and Phone): its pages (routes), each a stack of sections from the Section Library, a header and a footer, a Theme Studio theme, connected content and publishing. An archived site is its owner's alone: it can't be read or changed until unarchive_site moves it out, and find_sites lists archived sites only with archived true.
create_site makes one: from a template (an id from list_templates), blank, described in words that AI drafts from, or from a name alone, which change_site's start then begins.
read_site reads it as its site view: every page with its route and sections, the theme and the publish state; ref one page or section for its node ids.
change_site changes it as the editor does, many changes as one edit: pages, sections, their words, pictures and Design props, the theme, settings and connected content. list_site_layouts says what each section layout holds, a kind at a time.
publish_site publishes or unpublishes it. style_site changes the theme, finish or font of its tab.
search_icons finds icon ids for an item's "icon"; list_images lists the user's pictures for an image's src.
A site is never made of drawn elements: no tool places shapes, arrows or text on a canvas. An older site may still store some, kept as they were; read_site format "json" returns them.`;
