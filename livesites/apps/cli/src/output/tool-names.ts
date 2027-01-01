// The CLI's words for the MCP tools the shared refusals name (docs/specs/015-api/cli.md "Output"): one engine answers
// both, and its messages say "read it with read_site", which is no command here. Each tool maps to the command that
// does its job, and an error names that instead.

// Each MCP tool by the command that does what it does: `<resource> <verb>`, or a top-level command and its words.
export const COMMAND_OF_TOOL: Readonly<Record<string, string>> = {
  find_sites: 'site ls',
  read_site: 'site view',
  view_tab: 'tab view',
  view_live: 'watch',
  list_templates: 'template ls',
  search_icons: 'icon search',
  create_site: 'site create',
  share_site: 'site share',
  rename_site: 'site rename',
  style_site: 'tab style',
  delete_site: 'site rm',
  list_trash: 'site ls --trash',
  restore_site: 'site restore',
  archive_site: 'site archive',
  unarchive_site: 'site unarchive',
  list_threads: 'comment ls',
  change_threads: 'comment add',
  list_rules: 'rule ls',
  change_rules: 'rule set',
  list_images: 'image ls',
  upload_image: 'image add',
  delete_image: 'image rm',
  change_site: 'site change',
  list_site_layouts: 'site layouts',
  publish_site: 'site publish',
};

// read_site with a view: the views with commands of their own name those, the rest `tab view --view`.
const COMMAND_OF_VIEW: Readonly<Record<string, string>> = {
  overview: 'site view',
  site: 'site outline',
};
const READ_VIEW = /\bread_site (?:with )?view "(\w+)"/g;

const TOOL_WORD = new RegExp(`\\b(${Object.keys(COMMAND_OF_TOOL).join('|')})\\b`, 'g');

/** `text` with each MCP tool it names written as the CLI command: "change_site" → "livesites site change", and
 *  `read_site view "site"` → "livesites site outline". */
export function inCliWords(text: string): string {
  return text
    .replace(
      READ_VIEW,
      (_, view: string) => `livesites ${COMMAND_OF_VIEW[view] ?? `tab view --view ${view}`}`,
    )
    .replace(TOOL_WORD, (tool) => `livesites ${COMMAND_OF_TOOL[tool]}`);
}
