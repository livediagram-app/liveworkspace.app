// Pictures in an agent's Markdown (liveknowledge/docs/specs/024-agents/knowledgebase-for-agents.md "Pictures in a page's
// Markdown"; livedocuments/docs/specs/024-agents/pages-for-agents.md "Pictures in an article's Markdown"): `![alt](src)` found outside code, a picture written on a line of its own, one inside other writing moved
// to follow its block, and the sources rewritten. Which sources are pictures is the caller's (`takes`): the reader
// keeps every other `![alt](src)` as the words it was written as. Pure, and linear in the text: each `![` is looked at
// once and each scan stops at the next `]`, `)` or white space.
import { closesFence, fenceOpening } from './article-markdown';

export type MarkdownPicture = { alt: string; src: string };

// A gallery picture's id: the media service's UUID. Any other source (a path, an `http` address) is no gallery picture.
const GALLERY_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Whether a picture's source names a gallery picture by its id. */
export const isGalleryPictureSrc = (src: string): boolean => GALLERY_ID.test(src);

/** Whether a picture's source is a public address the agent tools fetch into the gallery. */
export const isPictureUrlSrc = (src: string): boolean => /^https:\/\/[^\s]+$/i.test(src);

/** Which sources a reader takes as pictures. */
export type PictureSourceTest = (src: string) => boolean;

type Found = MarkdownPicture & { start: number; end: number };

// The picture starting at `at` (a `![`): its alt (escapes released) and source, and where it ends; with `next`, where
// the next search may start when it is none.
function pictureAt(line: string, at: number): { found: Found | null; next: number } {
  let alt = '';
  let i = at + 2;
  while (i < line.length && line[i] !== ']') {
    if (line[i] === '\\' && i + 1 < line.length) {
      alt += line[i + 1];
      i += 2;
    } else alt += line[i++];
  }
  // No `]` after this `![`: none after any later one either.
  if (i >= line.length) return { found: null, next: line.length };
  if (line[i + 1] !== '(') return { found: null, next: i + 1 };
  let j = i + 2;
  while (j < line.length && line[j] !== ')' && line[j] !== '(' && !/\s/.test(line[j]!)) j++;
  if (line[j] !== ')' || j === i + 2) return { found: null, next: i + 1 };
  return { found: { alt, src: line.slice(i + 2, j), start: at, end: j + 1 }, next: j + 1 };
}

/** The pictures `takes` accepts on one line, in order, with where each sits. */
function picturesOn(line: string, takes: PictureSourceTest): Found[] {
  const out: Found[] = [];
  let at = line.indexOf('![');
  while (at >= 0) {
    // An escaped `!` (`\![`) is the words.
    if (at > 0 && line[at - 1] === '\\') {
      at = line.indexOf('![', at + 2);
      continue;
    }
    const { found, next } = pictureAt(line, at);
    if (found && takes(found.src)) out.push(found);
    at = line.indexOf('![', next);
  }
  return out;
}

/** The picture a whole line is (white space aside), or null. */
export function pictureOfLine(line: string, takes: PictureSourceTest): MarkdownPicture | null {
  const bare = line.trim();
  if (!bare.startsWith('![') || !bare.endsWith(')')) return null;
  const [one] = picturesOn(bare, takes);
  return one && one.start === 0 && one.end === bare.length ? { alt: one.alt, src: one.src } : null;
}

/** Each line of `lines` outside code, with whether it is code (a fence or inside one). */
function* withFences(lines: readonly string[]): Generator<[string, boolean]> {
  let open = 0;
  for (const line of lines) {
    if (open) {
      if (closesFence(line, open)) open = 0;
      yield [line, true];
      continue;
    }
    open = fenceOpening(line);
    yield [line, open !== 0];
  }
}

/** Every picture `takes` accepts in the Markdown, outside code, in order. */
export function markdownPictures(markdown: string, takes: PictureSourceTest): MarkdownPicture[] {
  const out: MarkdownPicture[] = [];
  for (const [line, code] of withFences(markdown.split('\n')))
    if (!code && line.includes('![')) for (const p of picturesOn(line, takes)) out.push(p);
  return out.map(({ alt, src }) => ({ alt, src }));
}

/** A picture as Markdown: its alt's brackets and backslashes escaped, its line breaks spaces. */
export function pictureMarkdown({ alt, src }: MarkdownPicture): string {
  return `![${alt
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[\\[\]]/g, '\\$&')}](${src})`;
}

/**
 * The lines with each picture `takes` accepts inside other writing moved to a line of its own after that block (the
 * next blank line, code fence or the end), as an import places one: a picture is a block of its own. A line that is
 * a picture alone, and code, stay as they are. A picture that is a link's whole words leaves its description as them.
 */
export function withPicturesOnOwnLines(
  lines: readonly string[],
  takes: PictureSourceTest,
): string[] {
  const out: string[] = [];
  let waiting: string[] = [];
  const flush = () => {
    if (waiting.length) out.push('', ...waiting, '');
    waiting = [];
  };
  for (const [line, code] of withFences(lines)) {
    if (code || !line.trim()) {
      flush();
      out.push(line);
      continue;
    }
    const found = line.includes('![') ? picturesOn(line, takes) : [];
    if (found.length === 0 || pictureOfLine(line, takes)) {
      out.push(line);
      continue;
    }
    let rest = '';
    let from = 0;
    for (const p of found) {
      rest += line.slice(from, p.start);
      from = p.end;
      // The whole words of a link (a README badge): its description stays as them, or the link would have none.
      if (line[p.start - 1] === '[' && line.startsWith('](', p.end))
        rest += line.slice(p.start + 2, p.end - p.src.length - 3).trim() || p.src;
      waiting.push(pictureMarkdown(p));
    }
    rest += line.slice(from);
    if (rest.trim()) out.push(rest);
  }
  flush();
  return out;
}

/** The Markdown with each picture `takes` accepts outside code given the source `rename` answers. */
export function withPictureSources(
  markdown: string,
  takes: PictureSourceTest,
  rename: (src: string) => string,
): string {
  const out: string[] = [];
  for (const [line, code] of withFences(markdown.split('\n'))) {
    const found = code || !line.includes('![') ? [] : picturesOn(line, takes);
    if (found.length === 0) {
      out.push(line);
      continue;
    }
    let next = '';
    let from = 0;
    for (const p of found) {
      // Only the source changes: the alt stays exactly as written.
      const srcAt = p.end - 1 - p.src.length;
      next += line.slice(from, srcAt) + rename(p.src);
      from = p.end - 1;
    }
    out.push(next + line.slice(from));
  }
  return out.join('\n');
}
