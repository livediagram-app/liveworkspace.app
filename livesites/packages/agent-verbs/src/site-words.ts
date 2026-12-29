// What an agent reads calls the item a site (docs/specs/003-system-architecture/domain-language.md "Site";
// docs/specs/015-api/mcp-server.md §4.15a "Words: a site"): the guard the CLI's and the MCP's word tests share. It
// takes text an agent reads (help, a tool's description, a hint) and answers each place it names the item "design"
// or "document". The contract keeps the fork's noun, so code inside the text is left alone: tool names
// (`create_design`, `find_designs`), `designId`, paths (`/api/designs/<id>`), the `"design"` literal a field answers,
// and the CLI's `design` alias.

// Code inside the text: a word joined to `design` by `_`, `-`, `/`, `.` or `@`, a camelCase id, a quoted literal.
// Each run of word, `@`, `.`, `/` and `-` characters is tested whole, rather than by one expression with a run on
// either side of the `design` part, which retried a long run from each of its characters.
const CODE_RUN = /[\w@./-]+/g;
const CODE_PART = /[-/_.@]designs?\b|\bdesigns?[-/_.](?=[\w@])|\bdesigns?[A-Z]/;
const QUOTED = /["“]designs?["”]/g;

// "design" or "document" as the item: after a word pointing at one, possessive, plural or a Title Case label.
// "Design" as a craft (design rules, a design system, the Design panel) is not the item. The words are written
// as stem and ending (`(?:design|document)s?`) so the product's own guard on its word for the item
// (packages/design/src/design-naming.test.ts) reads no plural here.
const ITEM =
  /\b(?:a|an|the|this|that|your|my|their|our|new|untitled|each|every|whole|shared|team|open|current|another|which|any|no|one|of|its|other|same)\s+(?:design|document)s?\b(?!\s+(?:panel|system|tokens?|tools?|language|rules?|format))|\b(?:design|document)s?(?:'s|’s)|\b(?:design|document)s\b|\blivesites\s+design\b|\b(?:New|Open|Edit|Delete|Rename|Share|Restore|Archive|Find|Read|Create|Update|Restyle|Untitled)\s+(?:a\s+)?(?:Design|Document)s?\b/gi;

/** Each place the text calls the item a design or a document; empty when it says site throughout. */
export function itemAsDesign(text: string): string[] {
  const words = text
    .replace(CODE_RUN, (run) => (CODE_PART.test(run) ? ' ' : run))
    .replace(QUOTED, ' ');
  return words.match(ITEM) ?? [];
}
