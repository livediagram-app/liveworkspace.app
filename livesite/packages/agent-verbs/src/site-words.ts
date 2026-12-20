// What an agent reads calls the item a site (docs/specs/003-system-architecture/domain-language.md "Site";
// docs/specs/015-api/mcp-server.md §4.15a "Words: a site"): the guard the CLI's and the MCP's word tests share. It
// takes text an agent reads (help, a tool's description, a hint) and answers each place it names the item "design"
// or "document". The contract keeps the fork's noun, so code inside the text is left alone: tool names
// (`create_design`, `find_designs`), `designId`, paths (`/api/designs/<id>`), the `"design"` literal a field answers,
// and the CLI's `design` alias.

// Code inside the text: a word joined to `design` by `_`, `-`, `/`, `.` or `@`, a camelCase id, a quoted literal.
const CODE =
  /[\w@./-]*(?:[-/_.@]designs?\b|\bdesigns?[-/_.](?=[\w@])|\bdesigns?[A-Z]\w*)[\w@./-]*|["“]designs?["”]/g;

// "design" or "document" as the item: after a word pointing at one, possessive, plural or a Title Case label.
// "Design" as a craft (design rules, a design system, the Design panel) is not the item.
const ITEM =
  /\b(?:a|an|the|this|that|your|my|their|our|new|untitled|each|every|whole|shared|team|open|current|another|which|any|no|one|of|its|other|same)\s+(?:designs?|documents?)\b(?!\s+(?:panel|system|tokens?|tools?|language|rules?|format))|\b(?:designs?|documents?)(?:'s|’s)|\b(?:designs|documents)\b|\blivesite\s+design\b|\b(?:New|Open|Edit|Delete|Rename|Share|Restore|Archive|Find|Read|Create|Update|Restyle|Untitled)\s+(?:a\s+)?(?:Designs?|Documents?)\b/gi;

/** Each place the text calls the item a design or a document; empty when it says site throughout. */
export function itemAsDesign(text: string): string[] {
  return text.replace(CODE, ' ').match(ITEM) ?? [];
}
