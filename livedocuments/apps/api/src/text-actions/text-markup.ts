// The markup AI on selected text writes the words in for the model, and reads its answer from
// (docs/specs/007-editor/ai-text-actions.md "Formatting survives"; blueprint "Interfaces and contracts"). One line a
// block: a list item's prefix, then its words with their marks as tags (<b>, <i>, <u>, <s>, <code>), each link as a
// numbered token (<a1>...</a1>) whose address never leaves here, a line break as <br>. Read back by a left-to-right
// tokenizer, never a regular expression with repeats: a tag it does not know, or one that does not match, is kept as
// text; one left open closes at its line's end.
import type { AiTextBlock, AiTextList, AiTextMark, AiTextSpan } from '@livedocuments/api-schema';

const TAG_OF: Record<AiTextMark, string> = {
  bold: 'b',
  italic: 'i',
  underline: 'u',
  strike: 's',
  code: 'code',
};
const MARK_OF: Record<string, AiTextMark> = {
  b: 'bold',
  strong: 'bold',
  i: 'italic',
  em: 'italic',
  u: 'underline',
  s: 'strike',
  del: 'strike',
  code: 'code',
};
// The marks in the one order every span writes them, so the same marks always read the same.
const MARK_ORDER: readonly AiTextMark[] = ['bold', 'italic', 'underline', 'strike', 'code'];

/** The words as markup, with each link token's address and words (token N is index N - 1). */
export type Markup = { markup: string; links: string[]; linkTexts: string[] };

/** A span as read back: its link a token number, mapped to its address by the caller. */
export type ReadSpan = { text: string; marks?: AiTextMark[]; linkId?: number };
export type ReadBlock = { spans: ReadSpan[]; list?: AiTextList };

const escapeText = (text: string): string => {
  let out = '';
  for (const ch of text) {
    if (ch === '&') out += '&amp;';
    else if (ch === '<') out += '&lt;';
    else if (ch === '>') out += '&gt;';
    else if (ch === '\n') out += '<br>';
    else out += ch;
  }
  return out;
};

const isDigit = (ch: string | undefined): boolean => ch !== undefined && ch >= '0' && ch <= '9';

/** The list prefix a line starts with, and how long it is; null when it starts with none. */
function prefixOf(line: string): { list: AiTextList; length: number } | null {
  const c0 = line[0];
  if ((c0 === '-' || c0 === '*' || c0 === '•') && line[1] === ' ')
    return { list: 'bullet', length: 2 };
  if (
    c0 === '[' &&
    (line[1] === ' ' || line[1] === 'x' || line[1] === 'X') &&
    line[2] === ']' &&
    line[3] === ' '
  )
    return { list: 'todo', length: 4 };
  let i = 0;
  while (i < 4 && isDigit(line[i])) i += 1;
  if (i > 0 && (line[i] === '.' || line[i] === ')') && line[i + 1] === ' ')
    return { list: 'numbered', length: i + 2 };
  return null;
}

/** The words of `blocks` as markup. */
export function toMarkup(blocks: readonly AiTextBlock[]): Markup {
  const links: string[] = [];
  const linkTexts: string[] = [];
  const lines: string[] = [];
  let number = 0;
  for (const block of blocks) {
    number = block.list === 'numbered' ? number + 1 : 0;
    let line =
      block.list === 'bullet'
        ? '- '
        : block.list === 'numbered'
          ? `${number}. `
          : block.list === 'todo'
            ? '[ ] '
            : '';
    let open: { href: string; id: number } | null = null;
    block.spans.forEach((span, index) => {
      if (span.text === '') return;
      if (open && open.href !== span.link) {
        line += `</a${open.id}>`;
        open = null;
      }
      if (span.link && !open) {
        links.push(span.link);
        linkTexts.push('');
        open = { href: span.link, id: links.length };
        line += `<a${open.id}>`;
      }
      if (open) linkTexts[open.id - 1] += span.text;
      const marks = MARK_ORDER.filter((m) => span.marks?.includes(m));
      let text = escapeText(span.text);
      // Words that would read as a list's prefix on a line that is no list item: its first character as an entity.
      if (index === 0 && !block.list && line === '' && prefixOf(span.text))
        text = `&#${span.text.codePointAt(0)};${escapeText(span.text.slice(1))}`;
      line +=
        marks.map((m) => `<${TAG_OF[m]}>`).join('') +
        text +
        [...marks]
          .reverse()
          .map((m) => `</${TAG_OF[m]}>`)
          .join('');
    });
    if (open) line += `</a${(open as { id: number }).id}>`;
    lines.push(line);
  }
  return { markup: lines.join('\n'), links, linkTexts };
}

const ENTITIES: Record<string, string> = {
  lt: '<',
  gt: '>',
  amp: '&',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

// The longest tag and entity looked for: anything longer is text.
const TAG_MAX = 12;
const ENTITY_MAX = 10;

/** An entity at `at` (its `&`), decoded, with its length; null when there is none. */
function entityAt(line: string, at: number): { text: string; length: number } | null {
  const end = line.indexOf(';', at);
  if (end < 0 || end - at > ENTITY_MAX) return null;
  const name = line.slice(at + 1, end);
  if (ENTITIES[name] !== undefined) return { text: ENTITIES[name], length: end - at + 1 };
  if (name[0] === '#') {
    const hex = name[1] === 'x' || name[1] === 'X';
    const digits = name.slice(hex ? 2 : 1);
    if (!digits) return null;
    const code = Number.parseInt(digits, hex ? 16 : 10);
    if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return null;
    // Only digits of the base: "&#12ab;" is text.
    for (const ch of digits) if (!(isDigit(ch) || (hex && /[a-f]/i.test(ch)))) return null;
    return { text: String.fromCodePoint(code), length: end - at + 1 };
  }
  return null;
}

type Tag =
  | { kind: 'mark'; mark: AiTextMark; close: boolean }
  | { kind: 'link'; id: number | null; close: boolean }
  | { kind: 'break' };

/** A tag this markup knows at `at` (its `<`), with its length; null when there is none. */
function tagAt(line: string, at: number): { tag: Tag; length: number } | null {
  const end = line.indexOf('>', at);
  if (end < 0 || end - at > TAG_MAX) return null;
  let name = line
    .slice(at + 1, end)
    .trim()
    .toLowerCase();
  const close = name.startsWith('/');
  if (close) name = name.slice(1);
  if (name.endsWith('/')) name = name.slice(0, -1).trim();
  const length = end - at + 1;
  if (name === 'br') return { tag: { kind: 'break' }, length };
  const mark = MARK_OF[name];
  if (mark) return { tag: { kind: 'mark', mark, close }, length };
  if (name[0] === 'a') {
    const digits = name.slice(1);
    if (digits === '' && close) return { tag: { kind: 'link', id: null, close }, length };
    if (digits.length > 0 && digits.length <= 4 && [...digits].every(isDigit))
      return { tag: { kind: 'link', id: Number(digits), close }, length };
  }
  return null;
}

/** One line's words and marks, read left to right. */
function readLine(line: string): ReadSpan[] {
  const spans: ReadSpan[] = [];
  const marks = new Set<AiTextMark>();
  let linkId: number | null = null;
  let text = '';
  const flush = () => {
    if (!text) return;
    const span: ReadSpan = { text };
    const on = MARK_ORDER.filter((m) => marks.has(m));
    if (on.length) span.marks = on;
    if (linkId !== null) span.linkId = linkId;
    spans.push(span);
    text = '';
  };
  let i = 0;
  while (i < line.length) {
    const ch = line[i]!;
    if (ch === '<') {
      const found = tagAt(line, i);
      if (found) {
        const { tag } = found;
        if (tag.kind === 'break') text += '\n';
        else if (tag.kind === 'mark') {
          if (tag.close ? marks.has(tag.mark) : !marks.has(tag.mark)) {
            flush();
            if (tag.close) marks.delete(tag.mark);
            else marks.add(tag.mark);
          }
        } else if (tag.close) {
          if (linkId !== null && (tag.id === null || tag.id === linkId)) {
            flush();
            linkId = null;
          }
        } else if (tag.id !== null && tag.id !== linkId) {
          flush();
          linkId = tag.id;
        }
        i += found.length;
        continue;
      }
    } else if (ch === '&') {
      const found = entityAt(line, i);
      if (found) {
        text += found.text;
        i += found.length;
        continue;
      }
    }
    text += ch;
    i += 1;
  }
  flush();
  return spans;
}

/** Same marks and link. */
const sameLook = (a: ReadSpan, b: ReadSpan): boolean =>
  a.linkId === b.linkId && (a.marks ?? []).join() === (b.marks ?? []).join();

/** Spans with no empty text, and neighbours that look alike merged. */
export function mergeSpans<S extends ReadSpan>(spans: readonly S[]): S[] {
  const out: S[] = [];
  for (const span of spans) {
    if (!span.text) continue;
    const last = out[out.length - 1];
    if (last && sameLook(last, span))
      out[out.length - 1] = { ...last, text: last.text + span.text };
    else out.push({ ...span });
  }
  return out;
}

/** The answer's blocks, or null when it holds no words. */
export function readMarkup(answer: string): ReadBlock[] | null {
  let lines = answer.replace(/\r\n?/g, '\n').split('\n');
  // A code fence around the whole answer is dropped.
  while (lines.length && lines[0]!.trim() === '') lines.shift();
  while (lines.length && lines[lines.length - 1]!.trim() === '') lines.pop();
  if (lines[0]?.trim().startsWith('```')) {
    lines = lines.slice(1);
    if (lines[lines.length - 1]?.trim().startsWith('```')) lines = lines.slice(0, -1);
  }
  const blocks: ReadBlock[] = [];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) continue;
    const prefix = prefixOf(line);
    const spans = mergeSpans(readLine(prefix ? line.slice(prefix.length) : line));
    if (spans.every((s) => s.text.trim() === '')) continue;
    blocks.push(prefix ? { spans, list: prefix.list } : { spans });
  }
  return blocks.length ? blocks : null;
}

/** The link token numbers the blocks hold. */
export function linkIdsOf(blocks: readonly ReadBlock[]): Set<number> {
  const ids = new Set<number>();
  for (const b of blocks) for (const s of b.spans) if (s.linkId !== undefined) ids.add(s.linkId);
  return ids;
}

/** Read blocks as the wire's, each token mapped to its address (a token the words never had is no link). */
export function toWireBlocks(
  blocks: readonly ReadBlock[],
  links: readonly string[],
): AiTextBlock[] {
  return blocks.map((b) => {
    const spans: AiTextSpan[] = b.spans.map((s) => {
      const span: AiTextSpan = { text: s.text };
      if (s.marks?.length) span.marks = [...s.marks];
      const href = s.linkId !== undefined ? links[s.linkId - 1] : undefined;
      if (href) span.link = href;
      return span;
    });
    return b.list ? { spans, list: b.list } : { spans };
  });
}
