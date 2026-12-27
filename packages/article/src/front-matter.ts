// The front matter a Markdown text opens with (livedocuments/docs/specs/024-agents/pages-for-agents.md
// "write_article", "Front matter"): the lines between a first line `---` and the next `---`, when they are fields.
// Read as front matter whatever they held, writing between two dividers at the top of a page was taken for it and lost.

const FRONT_MATTER = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/;
// A line of YAML's: a field (`title: ...`, `"a key": ...`), a list's item, a comment, a line stepped in (a field's own
// value carried on), or the end of a list or map written over several lines.
const FIELD = /^(?:"[^"]*"|'[^']*'|[^\s"'#>*+[\]{}|`-][^:]*):(?:\s|$)/;
const MORE = /^(?:\s|#|-(?:\s|$)|[\]}])/;

/**
 * `text`'s front matter (`fields`, its lines) and what follows it; null when it opens with none. The first line in it
 * is a field or a comment and every other is YAML's, so a divider with writing under it is a divider.
 */
export function readFrontMatter(text: string): { fields: string[]; body: string } | null {
  const found = FRONT_MATTER.exec(text);
  if (!found) return null;
  const fields = found[1]!.split('\n').map((line) => line.trimEnd());
  if (!FIELD.test(fields[0]!) && !fields[0]!.startsWith('#')) return null;
  if (!fields.some((line) => FIELD.test(line))) return null;
  if (!fields.every((line) => line === '' || FIELD.test(line) || MORE.test(line))) return null;
  return { fields, body: text.slice(found[0].length) };
}
