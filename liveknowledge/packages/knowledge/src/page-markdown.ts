// A page's Markdown as an agent reads and changes it (docs/specs/024-agents/knowledgebase-for-agents.md): one
// heading's section or a first part of the page instead of the whole of it, and one passage replaced by another.
// Pure text work: the Markdown itself is `articleToMarkdown`'s (@liveknowledge/document).

import {
  cutText,
  articleRunsText,
  closesFence,
  fenceOpening,
  parseInline,
  withoutClosingHashes,
} from '@liveknowledge/document';
import { MAX_HEADING_PATH_CHARS } from './passages';

/** A heading line of the Markdown, outside any code fence. */
export type MarkdownHeading = { level: number; text: string; line: number };

const HEADING = /^(#{1,6})\s(.*)$/;

// Words no mark or escape can be in, as most headings are: nothing in them to read, however long.
const PLAIN = /^[\p{L}\p{N}\s.,:;'"()?#/-]*$/u;
// The heading's words as the page shows them: its marks and escapes read, its closing hashes dropped ("## Title ##").
// The Markdown escapes some of a heading's own characters (`1\. Set Up`, `snake\_case`), and an agent asks for one by
// its words, as a search answer names it.
const headingText = (rest: string): string => {
  const text = withoutClosingHashes(rest);
  return (PLAIN.test(text) ? text : articleRunsText(parseInline(text))).trim();
};

/** Told each line in turn, whether it is a code fence's or in one. A fence closes on a line of its own marks alone, at
 *  least as many, as the page's reader closes it: code that shows Markdown keeps its own ``` lines inside. */
function codeLines(): (line: string) => boolean {
  let fence = 0;
  return (line) => {
    if (fence === 0) {
      fence = fenceOpening(line);
      return fence !== 0;
    }
    if (closesFence(line, fence)) fence = 0;
    return true;
  };
}

export function markdownHeadings(markdown: string): MarkdownHeading[] {
  const out: MarkdownHeading[] = [];
  const inCode = codeLines();
  markdown.split('\n').forEach((text, line) => {
    if (!inCode(text)) {
      const found = HEADING.exec(text);
      if (found) out.push({ level: found[1]!.length, text: headingText(found[2]!), line });
    }
  });
  return out;
}

const headingKey = (text: string) =>
  text
    .replace(/[*_`\\]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/** The heading `heading` names: by its words, the first that reads so, or as a search answer names the headings a
 *  passage sits under, outermost first ("Runbook > Deploys"), each cut as a passage's path cuts it. -1 for none. */
function headingAt(headings: readonly MarkdownHeading[], heading: string): number {
  const key = headingKey(heading.replace(/^#{1,6}(?:\s+|$)/, ''));
  if (!key) return -1;
  const at = headings.findIndex((h) => headingKey(h.text) === key);
  if (at >= 0) return at;
  const wanted = heading.split(' > ').map(headingKey);
  if (wanted.length < 2) return -1;
  // The headings the one being read sits under, itself last.
  const path: { level: number; key: string }[] = [];
  return headings.findIndex(({ level, text }) => {
    while (path.length && path[path.length - 1]!.level >= level) path.pop();
    path.push({ level, key: headingKey(text.slice(0, MAX_HEADING_PATH_CHARS)) });
    const under = path.filter((p) => p.key);
    return (
      path[path.length - 1]!.key !== '' &&
      under.length >= wanted.length &&
      wanted.every((w, i) => under[under.length - wanted.length + i]!.key === w)
    );
  });
}

/** One heading's section: its line through to the next heading of its level or above. Undefined when no heading
 *  reads as `heading` (case, spacing, emphasis marks and escapes aside; `headingAt`). */
export function markdownSection(markdown: string, heading: string): string | undefined {
  const headings = markdownHeadings(markdown);
  const at = headingAt(headings, heading);
  if (at < 0) return undefined;
  const from = headings[at]!;
  const next = headings.slice(at + 1).find((h) => h.level <= from.level);
  const lines = markdown.split('\n');
  return lines
    .slice(from.line, next ? next.line : lines.length)
    .join('\n')
    .trim();
}

/** The Markdown's first part, cut at the last paragraph break that fits (mid paragraph only when the first one
 *  alone is longer), and how many characters were left out. */
export function cutMarkdown(
  markdown: string,
  maxChars: number,
): { markdown: string; leftOut: number } {
  if (markdown.length <= maxChars) return { markdown, leftOut: 0 };
  const head = cutText(markdown, Math.max(0, maxChars));
  const at = head.lastIndexOf('\n\n');
  const kept = (at > 0 ? head.slice(0, at) : head).trimEnd();
  return { markdown: kept, leftOut: markdown.length - kept.length };
}

const escaped = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Where `passage` sits in the Markdown: as written, else with any run of spaces and line breaks matching any other
 *  (a passage copied from a wrapped or re-flowed read). */
function passageMatches(markdown: string, passage: string): { at: number; length: number }[] {
  const wanted = passage.trim();
  if (!wanted) return [];
  const exact: { at: number; length: number }[] = [];
  for (
    let at = markdown.indexOf(wanted);
    at >= 0;
    at = markdown.indexOf(wanted, at + wanted.length)
  )
    exact.push({ at, length: wanted.length });
  if (exact.length > 0) return exact;
  const loose = new RegExp(wanted.split(/\s+/).map(escaped).join('\\s+'), 'g');
  return [...markdown.matchAll(loose)].map((m) => ({ at: m.index, length: m[0].length }));
}

export type PassageRefusal = 'passage_not_found' | 'passage_ambiguous';

/** The Markdown with the one place `before` sits replaced by `after`; a refusal when it sits nowhere, or in more
 *  than one place. */
export function replacePassage(
  markdown: string,
  before: string,
  after: string,
): { markdown: string } | { refusal: PassageRefusal } {
  const found = passageMatches(markdown, before);
  if (found.length === 0) return { refusal: 'passage_not_found' };
  if (found.length > 1) return { refusal: 'passage_ambiguous' };
  const { at, length } = found[0]!;
  return { markdown: markdown.slice(0, at) + after.trim() + markdown.slice(at + length) };
}

// Table lines are read trimmed, cell by cell, never with one regex over the line: an agent writes these lines, and a
// pattern of `\s*` runs around optional pipes backtracks polynomially on a long run of spaces or tabs.

/** A table row: `| … |`, two pipes at least. */
function isTableLine(line: string): boolean {
  const t = line.trim();
  return t.length >= 2 && t.startsWith('|') && t.endsWith('|');
}

const RULE_CELL = /^:?-{3,}:?$/;

/** A table's header rule: `| --- | :---: |`, its outer pipes optional, every cell three dashes or more. */
function isTableRule(line: string): boolean {
  const t = line.trim();
  if (!t.includes('-')) return false;
  const inner = t.slice(
    t.startsWith('|') ? 1 : 0,
    t.endsWith('|') && t.length > 1 ? -1 : undefined,
  );
  return inner.split('|').every((cell) => RULE_CELL.test(cell.trim()));
}

/** Whether `text` is nothing but table rows, with no header rule: rows meant for a table already on the page. */
export function isBareTableRows(text: string): boolean {
  const lines = text.split('\n').filter((line) => line.trim() !== '');
  return lines.length > 0 && lines.every((line) => isTableLine(line) && !isTableRule(line));
}

/** The Markdown with bare table `rows` added under the last row of its last table (outside code fences); null when
 *  `rows` are not bare rows, or the Markdown holds no table. Appended on their own, rows with no header are not a
 *  table, and read as a paragraph of pipes (owner 2026-11-22, an accepted suggestion). */
export function appendTableRows(markdown: string, rows: string): string | null {
  if (!isBareTableRows(rows)) return null;
  const lines = markdown.split('\n');
  const inCode = codeLines();
  let lastRow = -1;
  lines.forEach((line, at) => {
    if (!inCode(line) && isTableRule(line) && at > 0 && isTableLine(lines[at - 1]!)) {
      let end = at;
      while (end + 1 < lines.length && isTableLine(lines[end + 1]!)) end++;
      lastRow = end;
    }
  });
  if (lastRow < 0) return null;
  const added = rows
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => line.trim());
  return [...lines.slice(0, lastRow + 1), ...added, ...lines.slice(lastRow + 1)].join('\n');
}
