// An article's writing as the Markdown agents read and write (livedocuments/docs/specs/024-agents/
// pages-for-agents.md "write_article", "Reading: the pages view"): the editor's paste reading
// (article-markdown) plus what only an agent's text carries, front matter for the title and
// subtitle, `\pagebreak` lines and `[zone <id>]` lines standing for the article's zones. Both ways
// are pure; reading back what was written keeps every block's type, style, list, level, check and
// text (underline, colours, highlights, superscript and subscript have no Markdown and read as
// plain text).
import {
  MAX_ARTICLE_BLOCK_TEXT,
  nextArticleBlockId,
  pageOfRun,
  type ArticleBlock,
  type ArticleFlow,
  type ArticleRun,
  type ArticleZoneBlock,
} from './article-flow';
import { listNesting } from './article-list-nesting';
import {
  closesFence,
  escapeClosingHashes,
  fenceOpening,
  isTableRow,
  parseMarkdownBlocks,
  CELL_BREAK_TAG,
  SPACE_REF,
  spaceWrapped,
  takeFootnoteDefinitions,
  type FootnoteNotes,
  withFootnoteRefs,
} from './article-markdown';
import { articleRunsText } from './article-footnotes';
import {
  pictureOfLine,
  withPicturesOnOwnLines,
  type MarkdownPicture,
  type PictureSourceTest,
} from './article-markdown-pictures';
import { articleTableText, type ArticleTableBlock } from './article-table';

/** A page link as Markdown. Brackets and line breaks in a title would end the link early, so they read as spaces. */
export const pageLinkMarkdown = (title: string): string =>
  `[[${title.replace(/[[\]\n]/g, ' ').trim()}]]`;

// The most Markdown one write takes: 5,000 blocks of ~80 characters, far inside a tab's row.
export const ARTICLE_MARKDOWN_MAX = 400_000;

const FRONT_MATTER = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/;
const ZONE_LINE = /^\[zone ([^\]\s]{1,64})\]$/;
const PAGE_BREAK_LINE = /^\\pagebreak$/;

type ArticleFromMarkdown =
  | {
      blocks: ArticleBlock[];
      // Zones of `current` the text keeps, and those it leaves out (to be removed with their elements).
      keptZones: string[];
      droppedZones: string[];
    }
  | { unknownZone: string }
  // A paragraph (a run of lines with no blank line between) longer than a block holds: refused
  // rather than cut, as the editor's reading would cut it.
  | { tooLong: true };

const unquote = (v: string) =>
  v
    .trim()
    .replace(/^(["'])(.*)\1$/, '$2')
    .trim();

function frontMatterOf(text: string): { title?: string; subtitle?: string; body: string } {
  const m = FRONT_MATTER.exec(text);
  if (!m) return { body: text };
  const out: { title?: string; subtitle?: string; body: string } = {
    body: text.slice(m[0].length),
  };
  for (const line of m[1]!.split('\n')) {
    const field = /^\s*(title|subtitle)\s*:\s*(.*)$/i.exec(line);
    if (!field) continue;
    const value = unquote(field[2]!);
    if (value) out[field[1]!.toLowerCase() as 'title' | 'subtitle'] = value;
  }
  return out;
}

// A title's text in front matter: `[^`, and a backslash before a `[`, a backslash or the end, escaped with a backslash,
// so only a footnote's own reference reads back as one. Other backslashes stay as written (`C:\docs`).
const escapeFrontText = (text: string) => text.replace(/\\(?=[\\[]|$)|\[(?=\^)/g, '\\$&');
const FRONT_SLASH = '\ue012';
const FRONT_BRACKET = '\ue013';

/** A front matter title's runs: its footnote references read, its `\[` and `\\` escapes taken as the characters. */
function frontRuns(value: string, notes: FootnoteNotes): ArticleRun[] {
  const held = value.replace(/\\([\\[])/g, (_, c: string) =>
    c === '[' ? FRONT_BRACKET : FRONT_SLASH,
  );
  return withFootnoteRefs({ text: held }, notes).map((r) =>
    r.fn !== undefined
      ? r
      : { ...r, text: r.text.replaceAll(FRONT_BRACKET, '[').replaceAll(FRONT_SLASH, '\\') },
  );
}

/** Reads lines in order, answering true for each line that is a fence or inside one (as parseMarkdownBlocks reads
 *  them), so a line of code is never read as a table, a zone or a page break. */
function fenceTracker(): (line: string) => boolean {
  let open = 0;
  return (line) => {
    if (open) {
      if (closesFence(line, open)) open = 0;
      return true;
    }
    open = fenceOpening(line);
    return open !== 0;
  };
}

/**
 * How a reader places pictures (`![alt](src)`): the sources it takes, and the block each becomes, a zone of `current`
 * (kept, as a `[zone <id>]` line keeps one) or a new block whose id `fresh` mints; null leaves the picture as its
 * words. Without one, `![alt](src)` is read as any other text (livedocuments' articles).
 */
export type ArticlePictureReader = {
  takes: PictureSourceTest;
  block: (picture: MarkdownPicture, fresh: () => string) => ArticleBlock | null;
};

/**
 * Markdown as an article's blocks. `current` is the article being written over: a `[zone <id>]`
 * line keeps that zone there; a zone id it lacks answers `unknownZone`. Block ids are fresh (never
 * one of `current`'s) except a kept zone's. With `picture`, a picture is a block of its own: one on a line of its own
 * is placed there, one inside other writing after its block.
 */
export function articleFromMarkdown(
  text: string,
  current?: ArticleFlow,
  options: { picture?: ArticlePictureReader } = {},
): ArticleFromMarkdown {
  const zones = new Map(
    (current?.blocks ?? []).flatMap((b) => (b.type === 'zone' ? [[b.id, b] as const] : [])),
  );
  const { title, subtitle, body } = frontMatterOf(text.replace(/\r\n?/g, '\n'));
  // Fresh ids never meet one the article has, so appended blocks sit beside its own.
  const taken = new Set<string>((current?.blocks ?? []).map((b) => b.id));
  const fresh = () => {
    const id = nextArticleBlockId(taken);
    taken.add(id);
    return id;
  };
  const blocks: ArticleBlock[] = [];
  // Footnote definitions may sit anywhere (after the last block, as written): read from the whole text first. A title's
  // footnote is read from its front matter line too.
  const defined = takeFootnoteDefinitions(body.split('\n'));
  const { notes } = defined;
  const reader = options.picture;
  const lines = reader ? withPicturesOnOwnLines(defined.lines, reader.takes) : defined.lines;
  const heading = (style: 'title' | 'subtitle', value: string | undefined) => {
    if (value)
      blocks.push({
        id: fresh(),
        type: 'paragraph',
        style,
        runs: frontRuns(value, notes),
      });
  };
  heading('title', title);
  heading('subtitle', subtitle);
  const kept: string[] = [];
  let stretch: string[] = [];
  const flush = () => {
    if (stretch.length === 0) return;
    for (const b of parseMarkdownBlocks(stretch.join('\n'), notes))
      blocks.push({ ...b, id: fresh() });
    stretch = [];
  };
  let paragraph = 0;
  const fence = fenceTracker();
  for (const line of lines) {
    // A table's rows are cells, not one paragraph: a long table is bounded by the table's own caps.
    // A written `&#32;` is one space of the block's text, so kept edge spaces never make a block read back too long.
    const fenced = fence(line);
    // Code is cut into blocks that fit as it is read (parseMarkdownBlocks), so its lines count towards no paragraph.
    paragraph = line.trim() && !fenced && !isTableRow(line) ? paragraph + textLength(line) + 1 : 0;
    if (paragraph > MAX_ARTICLE_BLOCK_TEXT) return { tooLong: true };
    const bare = line.trim();
    const zone = fenced ? null : ZONE_LINE.exec(bare);
    if (zone) {
      const block = zones.get(zone[1]!);
      if (!block) return { unknownZone: zone[1]! };
      flush();
      if (!kept.includes(block.id)) {
        blocks.push(block);
        kept.push(block.id);
      }
      continue;
    }
    const picture = fenced || !reader ? null : pictureOfLine(bare, reader.takes);
    const placed = picture ? reader!.block(picture, fresh) : null;
    if (placed) {
      flush();
      // A zone of the article's own is kept, once, as its `[zone <id>]` line keeps it.
      if (zones.has(placed.id)) {
        if (!kept.includes(placed.id)) {
          blocks.push(placed);
          kept.push(placed.id);
        }
      } else blocks.push(placed);
      continue;
    }
    if (!fenced && PAGE_BREAK_LINE.test(bare)) {
      flush();
      blocks.push({ id: fresh(), type: 'pageBreak' });
      continue;
    }
    stretch.push(line);
  }
  flush();
  return {
    blocks,
    keptZones: kept,
    droppedZones: [...zones.keys()].filter((id) => !kept.includes(id)),
  };
}

// Markdown's own characters in plain text, escaped so the text reads back as written (a literal `&#32;` too, which
// reads as a space).
const escapeText = (text: string) => text.replace(/([\\`*_~[\]]|&(?=#32;))/g, '\\$1');

// A block's text that would open a line as a heading, quote, list item or divider is escaped there.
const escapeLineStart = (line: string) =>
  line.replace(/^(\s*)([#>+-]|\d+(?=[.)]))/, (_, space: string, mark: string) =>
    /\d/.test(mark) ? `${space}${mark}\\` : `${space}\\${mark}`,
  );

// Inline code as CommonMark writes it: fenced by one more backtick than its longest backtick run,
// and padded with a space each side when it starts or ends in a backtick, or in a space at both
// ends (the reader strips one such pair), so any text reads back as written.
function codeSpan(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((r) => r.length));
  const fence = '`'.repeat(longest + 1);
  const pad = /^`|`$/.test(text) || spaceWrapped(text) ? ' ' : '';
  return fence + pad + text + pad + fence;
}

// A link's address as the reader takes it back: its parentheses and backslashes escaped, so an address such as
// `https://en.wikipedia.org/wiki/Mercury_(planet)` is not cut at its first `)`, and its white space percent-encoded
// (`%20`), since Markdown ends an address at white space: written raw, the link read back as its literal text.
// A space is the white space an address holds in practice, so it is replaced as a plain string; any other is rare.
const encodeWhiteSpace = (href: string) =>
  /\s/.test(href) ? href.replaceAll(' ', '%20').replace(/\s/g, (c) => encodeURIComponent(c)) : href;
const escapeHref = (href: string) => encodeWhiteSpace(href.replace(/[\\()]/g, '\\$&'));

// Whether two runs are written with the same Markdown marks: what tells them apart (a colour, a highlight, a margin
// note) is not written.
const sameWrittenMarks = (a: ArticleRun, b: ArticleRun): boolean =>
  a.fn === undefined &&
  b.fn === undefined &&
  !!a.code === !!b.code &&
  !!a.b === !!b.b &&
  !!a.i === !!b.i &&
  !!a.s === !!b.s &&
  a.href === b.href &&
  pageOfRun(a) === pageOfRun(b);

// Plain white space with no line break, which bold or italic on both sides of it carries over (bridgedRuns).
const isPlainSpace = (run: ArticleRun): boolean =>
  run.fn === undefined &&
  !run.code &&
  !run.b &&
  !run.i &&
  !run.s &&
  !run.href &&
  !pageOfRun(run) &&
  run.text.length > 0 &&
  !run.text.trim() &&
  !run.text.includes('\n') &&
  !run.text.includes(LINE_BREAK);

/** A space between two bold (or italic) runs taken into them, so `**a** **b**` is written `**a b**`: pages whose
 *  bold had been split round inline code or a page link (`**Worktree** **`x`****:**`) read back whole. A space looks
 *  the same bold or not. */
function bridgedRuns(runs: readonly ArticleRun[]): readonly ArticleRun[] {
  let out: ArticleRun[] | null = null;
  for (let k = 1; k < runs.length - 1; k++) {
    const run = runs[k]!;
    if (!isPlainSpace(run)) continue;
    const before = runs[k - 1]!;
    const after = runs[k + 1]!;
    const b = !!before.b && !!after.b && before.fn === undefined && after.fn === undefined;
    const i = !!before.i && !!after.i && before.fn === undefined && after.fn === undefined;
    if (!b && !i) continue;
    out ??= [...runs];
    out[k] = { ...run, ...(b ? { b: true } : {}), ...(i ? { i: true } : {}) };
  }
  return out ?? runs;
}

/** Neighbouring runs written with the same marks joined into one: two code spans side by side (`a``b`) read back as
 *  one span holding the backticks, so code that was part highlighted or part commented came back with "``" in it. */
function writtenRuns(runs: readonly ArticleRun[]): readonly ArticleRun[] {
  if (runs.length < 2) return runs;
  const out: ArticleRun[] = [];
  for (const run of bridgedRuns(runs)) {
    const last = out[out.length - 1];
    if (last && sameWrittenMarks(last, run))
      out[out.length - 1] = { ...last, text: last.text + run.text };
    else out.push(run);
  }
  return out;
}

// A mark written round one or more runs: bold, italic, strikethrough, or a link to its address.
type WrittenMark = 'b' | 'i' | 's' | `a:${string}`;
// A span of writing: its mark, and what it holds (text already Markdown, or spans inside it).
type Span = { mark: WrittenMark | null; parts: (string | Span)[] };

const EMPHASIS: Record<'b' | 'i' | 's', string> = { b: '**', i: '*', s: '~~' };

// A run's marks, outermost first when nothing else decides: a link, then bold, italic and strikethrough.
const marksOfRun = (run: ArticleRun): WrittenMark[] => {
  if (run.fn !== undefined) return [];
  const marks: WrittenMark[] = [];
  if (run.href) marks.push(`a:${run.href}`);
  if (run.b) marks.push('b');
  if (run.i) marks.push('i');
  if (run.s) marks.push('s');
  return marks;
};

/** A run's own Markdown, without its marks: inline code, a page link `[[Title]]` (its brackets hold a title, never
 *  Markdown), a footnote's `[^n]`, or text with Markdown's characters escaped. A line break inside a heading or code
 *  reads back as a space (a body paragraph's, a quote's or a list item's is held as LINE_BREAK and written as a hard
 *  break, brokenMarkdown). */
function runText(run: ArticleRun, notes: NoteList): string {
  const fn = run.fn;
  if (fn !== undefined) return Array.from(run.text, () => `[^${notes.add(fn)}]`).join('');
  if (pageOfRun(run)) return pageLinkMarkdown(run.text);
  if (run.code) return codeSpan(run.text.replace(/\n/g, ' '));
  return escapeText(run.text).replace(/\n/g, ' ');
}

/**
 * Runs as nested spans, one span a mark however many runs it covers: bold round inline code or a page link stays one
 * bold (`**Worktree `node_modules`:**`), where marking each run apart wrote `**Worktree** **`node_modules`****:**`.
 * A mark open over the run before stays open while this run has it; of the marks it opens, the one that lasts
 * longer goes outside.
 */
function spansOf(runs: readonly ArticleRun[], notes: NoteList): Span {
  const root: Span = { mark: null, parts: [] };
  const open: Span[] = [root];
  const marks = runs.map(marksOfRun);
  // How many runs from `k` on carry `mark`.
  const lasts = (mark: WrittenMark, k: number) => {
    let n = 0;
    while (k + n < runs.length && marks[k + n]!.includes(mark)) n++;
    return n;
  };
  runs.forEach((run, k) => {
    const want = marks[k]!;
    let keep = 1;
    while (keep < open.length && want.includes(open[keep]!.mark!)) keep++;
    open.length = keep;
    const held = new Set(open.map((s) => s.mark));
    const opening = want
      .filter((m) => !held.has(m))
      .map((m, order) => ({ m, order, lasts: lasts(m, k) }))
      .sort((a, b) => b.lasts - a.lasts || a.order - b.order);
    for (const { m } of opening) {
      const span: Span = { mark: m, parts: [] };
      open[open.length - 1]!.parts.push(span);
      open.push(span);
    }
    open[open.length - 1]!.parts.push(runText(run, notes));
  });
  return root;
}

// Edge white space a span's marks go inside of (runText has already made a heading's line breaks spaces).
const isEdgeSpace = (c: string) => c === LINE_BREAK || /\s/.test(c);

/** A span's Markdown, with the white space at its edges that must sit outside its marks: emphasis wraps its own text,
 *  so a space or line break at its edge goes outside (`**bold** text`, never `**bold **text`, which CommonMark does
 *  not read as bold). A link keeps its edge spaces inside its brackets (`[see ](…)`), where CommonMark keeps them;
 *  only a held line break (brokenMarkdown), and what lies beyond it, goes outside: written inside, `**Note:\` then
 *  `**more`, the marks read back as literal asterisks. A span holding only white space is written without its marks,
 *  so no empty `****` is ever written. Scanned from each end, never `/\s*$/`, which retries from every offset. */
function spanMarkdown(span: Span): { lead: string; body: string; tail: string } {
  const inner = span.parts
    .map((part) => {
      if (typeof part === 'string') return part;
      const out = spanMarkdown(part);
      return out.lead + out.body + out.tail;
    })
    .join('');
  if (span.mark === null) return { lead: '', body: inner, tail: '' };
  const link = span.mark.startsWith('a:');
  let start = 0;
  let breakEnd = 0;
  while (start < inner.length && isEdgeSpace(inner[start]!)) {
    if (inner[start] === LINE_BREAK) breakEnd = start + 1;
    start++;
  }
  let end = inner.length;
  let breakStart = inner.length;
  while (end > start && isEdgeSpace(inner[end - 1]!)) {
    if (inner[end - 1] === LINE_BREAK) breakStart = end - 1;
    end--;
  }
  if (start === end) return { lead: inner, body: '', tail: '' };
  const outerFrom = link ? breakEnd : start;
  const outerTo = link ? breakStart : end;
  const body = inner.slice(outerFrom, outerTo);
  const wrapped = link
    ? `[${body}](${escapeHref(span.mark.slice(2))})`
    : `${EMPHASIS[span.mark as 'b' | 'i' | 's']}${body}${EMPHASIS[span.mark as 'b' | 'i' | 's']}`;
  return { lead: inner.slice(0, outerFrom), body: wrapped, tail: inner.slice(outerTo) };
}

// A footnote is written as its number, `[^3]`, its note put in `notes` (written after the last block, articleToMarkdown).
function runsMarkdown(runs: readonly ArticleRun[], notes: NoteList): string {
  return spanMarkdown(spansOf(writtenRuns(runs), notes)).body;
}

// A line break inside a table cell, held while the cell's runs are written, then written `<br>`.
const CELL_BREAK = '\ue010';

// The `<` of a `<br>` the cell's text says, held while its runs are written, then written `\<` so it reads back as
// words, never as a line break.
const CELL_BR_TEXT = '\ue014';

// A cell's runs as a pipe table's cell: its bars escaped, a line break as `<br>`, a `<br>` in its text as `\<br>`.
// Backslashes are already escaped (escapeText), so a bar is the one character left to escape.
const cellMarkdown = (runs: readonly ArticleRun[], notes: NoteList) =>
  runsMarkdown(
    // Code is written as it is (a line break in it as a space, as codeSpan writes one): no escape holds in code.
    runs.map((r) =>
      r.code
        ? r
        : { ...r, text: r.text.replace(CELL_BREAK_TAG, CELL_BR_TEXT).replace(/\n/g, CELL_BREAK) },
    ),
    notes,
  )
    .split('|')
    .join('\\|')
    .replaceAll(CELL_BREAK, '<br>')
    .replaceAll(CELL_BR_TEXT, '\\<');

/** A table as a pipe table: its header row the header line, or an empty header line when it has
 *  none (which reads back as no header row). */
function tableMarkdown(t: ArticleTableBlock, notes: NoteList): string[] {
  const row = (cells: string[]) => `| ${cells.join(' | ')} |`;
  const rows = t.rows.map((r) => r.cells.map((cell) => cellMarkdown(cell, notes)));
  const head = t.header ? rows.shift()! : t.cols.map(() => '');
  return [row(head), row(t.cols.map(() => '---')), ...rows.map(row)];
}

// A title or subtitle in front matter, quoted when the reader would otherwise take its own quotes off (`unquote`):
// a title `"Quoted"` read back as `Quoted`.
const frontValue = (value: string) =>
  /^(["']).*\1$/.test(value) ? (value[0] === '"' ? `'${value}'` : `"${value}"`) : value;

const PARAGRAPH_PREFIX: Record<string, string> = { h1: '# ', h2: '## ', h3: '### ', quote: '> ' };

// A line break inside a body paragraph, a quote or a list item, held while its runs are written, then written as
// CommonMark's backslash hard break. Each line it starts is escaped as a block's first line is, so it never reads back
// as a heading or a list, and opens with `lead`: a quote's `> `, or a list item's indent under its text.
const LINE_BREAK = '\ue011';
function brokenMarkdown(runs: readonly ArticleRun[], notes: NoteList, lead = ''): string {
  const held = runsMarkdown(
    runs.map((r) => (r.code ? r : { ...r, text: r.text.replace(/\n/g, LINE_BREAK) })),
    notes,
  );
  const lines = held.split(LINE_BREAK);
  // A break at the block's end has no line after it to break to (it would read back as a literal backslash).
  while (lines.length > 1 && !lines[lines.length - 1]!.trim()) lines.pop();
  return lines
    .map((line, i) => {
      const written = escapeLineStart(keepEdgeSpaces(line));
      // A line of `=` under another would read back as a heading's underline, its words and the line's lost into it.
      return i > 0 && /^=+$/.test(written) ? `\\${written}` : written;
    })
    .join(`\\\n${lead}`);
}

// A line's leading and trailing spaces written `&#32;`: reading a line trims its edges (and two trailing spaces are a
// hard break), so an indented paragraph read back flush left.
function keepEdgeSpaces(line: string): string {
  let start = 0;
  while (line[start] === ' ') start++;
  if (start === line.length) return SPACE_REF.repeat(start);
  let end = line.length;
  while (line[end - 1] === ' ') end--;
  return SPACE_REF.repeat(start) + line.slice(start, end) + SPACE_REF.repeat(line.length - end);
}

// A line's length with each `&#32;` counted as the one space it reads as.
function textLength(line: string): number {
  let refs = 0;
  for (let i = line.indexOf(SPACE_REF); i >= 0; i = line.indexOf(SPACE_REF, i + SPACE_REF.length))
    refs++;
  return line.length - refs * (SPACE_REF.length - 1);
}

/** How a writer words a zone other than `[zone <id>]`: a picture's `![alt](src)` (article-markdown-pictures), or
 *  null for the zone line. */
export type ArticleZoneWriter = (zone: ArticleZoneBlock) => string | null;

/** An article's writing as Markdown, in the form articleFromMarkdown reads. */
export function articleToMarkdown(
  flow: ArticleFlow,
  options: { zone?: ArticleZoneWriter } = {},
): string {
  return articleMarkdownFrom(flow, 0, options).markdown;
}

/** The footnotes' texts, numbered as their references are written (from one past `before`), the notes after the last
 *  block. */
class NoteList {
  readonly texts: string[] = [];
  readonly before: number;
  constructor(before: number) {
    this.before = before;
  }
  /** The note's number. */
  add(text: string): number {
    return this.before + this.texts.push(text);
  }
}

/**
 * An article's writing as Markdown whose footnotes are numbered on from `notesBefore` (an earlier article's in the
 * same file: a repeated `[^1]` would read back as the first one's note), and how many notes it wrote.
 */
export function articleMarkdownFrom(
  flow: ArticleFlow,
  notesBefore: number,
  options: { zone?: ArticleZoneWriter } = {},
): { markdown: string; notes: number } {
  const blocks = [...flow.blocks];
  const front: string[] = [];
  const notes = new NoteList(notesBefore);
  for (const style of ['title', 'subtitle'] as const) {
    const at = blocks.findIndex((b) => b.type === 'paragraph' && b.style === style);
    if (at < 0) continue;
    // Front matter is plain text, but for a footnote on a title, written `[^1]` as in the body (it comes first). The
    // text's own `[^` is written `\[^`, so a title naming `[^1]` never reads back as a footnote (frontRuns).
    const text = (blocks[at] as { runs: ArticleRun[] }).runs
      .map((r) =>
        r.fn !== undefined
          ? Array.from(r.text, () => `[^${notes.add(r.fn!)}]`).join('')
          : escapeFrontText(r.text),
      )
      .join('');
    blocks.splice(at, 1);
    const value = text.replace(/\n/g, ' ').trim();
    if (value) front.push(`${style}: ${frontValue(value)}`);
  }
  const lines: string[] = front.length ? ['---', ...front, '---', ''] : [];
  // Without front matter, an opening divider is written `***`: as `---` it read back as the start of front matter,
  // and everything up to the next divider was taken for it and lost.
  let opening = !front.length;
  let numbers: number[] = [];
  // A list starting deeper than one level in, or stepping in twice at once, is written as it nests: more spaces than
  // that is the item before carried on, or code, to anything that reads Markdown.
  const nesting = listNesting();
  let prevList = false;
  for (const b of blocks) {
    const isList = b.type === 'list';
    // A list's items sit together; anything else is a paragraph of its own.
    if (prevList && !isList) lines.push('');
    if (!isList) {
      numbers = [];
      nesting.reset();
    }
    switch (b.type) {
      case 'paragraph': {
        // A heading is one line (CommonMark's are); a quote keeps its line breaks, each line its own `> `.
        const prefix = PARAGRAPH_PREFIX[b.style ?? ''];
        lines.push(
          prefix === undefined
            ? brokenMarkdown(b.runs, notes)
            : b.style === 'quote'
              ? prefix + brokenMarkdown(b.runs, notes, prefix)
              : prefix +
                escapeClosingHashes(escapeLineStart(keepEdgeSpaces(runsMarkdown(b.runs, notes)))),
          '',
        );
        break;
      }
      case 'list': {
        const level = nesting.level(b.level ?? 0, Math.min(1, b.level ?? 0));
        numbers = numbers.slice(0, level + 1);
        // A bullet or to-do at a level restarts that level's count, as the editor numbers them.
        numbers[level] = b.list === 'numbered' ? (numbers[level] ?? 0) + 1 : 0;
        const marker =
          b.list === 'numbered'
            ? `${numbers[level]}.`
            : b.list === 'todo'
              ? `- [${b.checked ? 'x' : ' '}]`
              : '-';
        // A line break carries the item on to a line indented under its text.
        const indent = '  '.repeat(level);
        lines.push(
          `${indent}${marker} ${brokenMarkdown(b.runs, notes, indent + ' '.repeat(marker.length + 1))}`,
        );
        break;
      }
      case 'code': {
        // One backtick more than the longest fence-like line of the code, so none of its lines closes the fence.
        const inner = Math.max(0, ...b.text.split('\n').map(fenceOpening));
        const fence = '`'.repeat(Math.max(3, inner + 1));
        lines.push(`${fence}${b.lang ?? ''}`, b.text, fence, '');
        break;
      }
      case 'divider':
        lines.push(opening ? '***' : '---', '');
        break;
      case 'pageBreak':
        lines.push('\\pagebreak', '');
        break;
      case 'zone':
        lines.push(options.zone?.(b) ?? `[zone ${b.id}]`, '');
        break;
      case 'table':
        lines.push(...tableMarkdown(b, notes), '');
        break;
      case 'toc':
        lines.push(b.depth ? `[TOC ${b.depth}]` : '[TOC]', '');
        break;
    }
    prevList = isList;
    opening = false;
  }
  if (prevList && notes.texts.length) lines.push('');
  notes.texts.forEach((note, i) => lines.push(`[^${notesBefore + i + 1}]: ${escapeText(note)}`));
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  return {
    markdown: lines.join('\n') + (lines.length ? '\n' : ''),
    notes: notes.texts.length,
  };
}

/** The words of an article's writing (its runs and code), as the answers count them. */
export function articleWordCount(flow: ArticleFlow): number {
  let words = 0;
  for (const b of flow.blocks) {
    // A footnote's reference is no word; its note's words count.
    const text =
      'runs' in b
        ? b.runs.map((r) => (r.fn === undefined ? r.text : ` ${r.fn} `)).join('')
        : b.type === 'code'
          ? b.text
          : b.type === 'table'
            ? articleTableText(b)
            : '';
    words += text.split(/\s+/).filter(Boolean).length;
  }
  return words;
}

/** An article's title: its first title block's text, else its first heading's, else "Untitled". */
export function articleTitleOf(flow: ArticleFlow): string {
  const textOf = (b: ArticleBlock | undefined) =>
    b && 'runs' in b ? articleRunsText(b.runs).trim() : '';
  const title = textOf(flow.blocks.find((b) => b.type === 'paragraph' && b.style === 'title'));
  if (title) return title;
  const heading = textOf(
    flow.blocks.find((b) => b.type === 'paragraph' && (b.style === 'h1' || b.style === 'h2')),
  );
  return heading || 'Untitled';
}
