// The CLI's words for the MCP tools the shared refusals name (docs/specs/015-api/cli.md "Output"): one engine answers
// both, and its messages say "read it with read_design", which is no command here. Each tool maps to the command that
// does its job, and an error names that instead.

// Each MCP tool by the command that does what it does: `<resource> <verb>`, or a top-level command and its words.
export const COMMAND_OF_TOOL: Readonly<Record<string, string>> = {
  find_designs: 'site ls',
  read_design: 'site view',
  view_tab: 'tab view',
  view_live: 'watch',
  list_templates: 'template ls',
  search_icons: 'icon search',
  create_design: 'site create',
  add_tab: 'tab add',
  update_design: 'changeset apply',
  share_design: 'site share',
  rename_design: 'site rename',
  style_design: 'tab style',
  delete_design: 'site rm',
  list_trash: 'site ls --trash',
  restore_design: 'site restore',
  archive_design: 'site archive',
  unarchive_design: 'site unarchive',
  list_threads: 'comment ls',
  change_tabs: 'tab folder',
  change_threads: 'comment add',
  list_rules: 'rule ls',
  change_rules: 'rule set',
  list_images: 'image ls',
  upload_image: 'image add',
  delete_image: 'image rm',
  change_pages: 'page set',
  // Most of what change_components does (a main's name, elements, archive) is `component set`; `component make` and
  // `element detach` do the rest.
  change_components: 'component set',
  change_site: 'site change',
  publish_site: 'site publish',
};

// read_design with a view: the views with commands of their own name those, the rest `tab view --view`.
const COMMAND_OF_VIEW: Readonly<Record<string, string>> = {
  components: 'component ls',
  pages: 'page ls',
  overview: 'site view',
  site: 'site outline',
};
const READ_VIEW = /\bread_design (?:with )?view "(\w+)"/g;

const TOOL_WORD = new RegExp(`\\b(${Object.keys(COMMAND_OF_TOOL).join('|')})\\b`, 'g');

/** `text` with each MCP tool it names written as the CLI command: "add_tab" → "livesite tab add", and
 *  `read_design view "components"` → "livesite component ls". */
export function inCliWords(text: string): string {
  return text
    .replace(
      READ_VIEW,
      (_, view: string) => `livesite ${COMMAND_OF_VIEW[view] ?? `tab view --view ${view}`}`,
    )
    .replace(TOOL_WORD, (tool) => `livesite ${COMMAND_OF_TOOL[tool]}`);
}
