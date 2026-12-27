// Reading one page's source text, and a Markdown page's title
// (docs/specs/020-import-export/blueprints/knowledgebase-import.md "Titles").

import { parseInline } from '@liveworkspace/article/article-markdown';
import { readFrontMatter } from '@liveworkspace/article/front-matter';
import { ImportSizeError, readText, type ArchiveFile } from './archive';
import type { ReadContext } from './draft';
import { proseLines } from './markdown-scan';
import { keyOf } from './paths';

/** The page's text, or null when it cannot be read: the page is then reported by name and the rest continue. */
export async function readPageSource(
  file: ArchiveFile,
  context: ReadContext,
): Promise<string | null> {
  context.used.add(keyOf(file.path));
  try {
    return await readText(file, context.limits.pageSourceBytes);
  } catch (error) {
    const tooLarge = error instanceof ImportSizeError;
    context.skipped.push({
      path: file.path,
      reason: tooLarge ? 'page-too-large' : 'page-failed',
      detail: tooLarge ? 'The page is too large to import.' : 'The page could not be read.',
    });
    return null;
  }
}

const HEADING_OPEN = /^#\s+/;
const CLOSING_RUN = /(?:^|\s)#+$/;

/**
 * A `# ` heading's words, or null for any other line. A closing run of `#` is markup only after a space (CommonMark):
 * "# Using C#" keeps its `#`. Trimmed by hand, in one pass over the line, rather than by a pattern whose backtracking
 * grows with a long run of spaces (a line of 4,000 spaces took 13 s).
 */
export function headingTitle(line: string): string | null {
  const open = HEADING_OPEN.exec(line);
  if (!open) return null;
  const words = line.slice(open[0].length).trimEnd();
  const closing = CLOSING_RUN.exec(words);
  // An ending `#` written escaped (`# C \#`, as an export writes such a title) is one of its words.
  return (closing ? words.slice(0, closing.index).trimEnd() : words).replace(/\\(?=#+$)/, '');
}

// A picture in a heading (a README's logo or badge): no word of the title.
const HEADING_PICTURE = /!\[([^[\]]*)\]\([^()\s]*\)/g;

/** A heading's words as a page's name, which holds no Markdown: `**Deploys**`, `` `useThing` `` and `[Guide](x.md)`
 *  are "Deploys", "useThing" and "Guide". A heading that is a picture alone is its description. */
function plainTitle(heading: string): string {
  const words =
    heading.replace(HEADING_PICTURE, '').trim() || heading.replace(HEADING_PICTURE, '$1');
  return parseInline(words)
    .map((run) => run.text)
    .join('')
    .trim();
}

type TitledMarkdown = {
  title: string | null;
  markdown: string;
  /** The front matter's `cover`: a picture's address, as an export from liveknowledge writes it. */
  cover?: string;
  /** The front matter's `subtitle`, as an export from liveknowledge or livedocuments writes it. */
  subtitle?: string;
};

/**
 * A Markdown page's title and its writing: the first `#` heading outside code, which leaves the writing when it
 * opens it (it becomes the page's Title block); a picture in it stays, first. Front matter is dropped, but for the
 * fields named here. No heading: a null title.
 */
export function titleOfMarkdown(source: string): TitledMarkdown {
  const text = source.replace(/\r\n?/g, '\n');
  const read = readFrontMatter(text);
  const front = read?.fields ?? [];
  const cover = frontMatterValue(front, 'cover');
  const subtitle = frontMatterValue(front, 'subtitle');
  const more = { ...(cover ? { cover } : {}), ...(subtitle ? { subtitle } : {}) };
  const said = frontMatterTitle(front);
  const lines = (read?.body ?? text).split('\n');
  for (const [index, line] of proseLines(lines)) {
    const title = headingTitle(line);
    if (!title) continue;
    const plain = plainTitle(title);
    if (!plain) continue;
    if (lines.slice(0, index).every((before) => before.trim() === ''))
      lines.splice(0, index + 1, ...(title.match(HEADING_PICTURE) ?? []));
    // The front matter's title when the heading is that title: a heading loses an ending ` #`, the field keeps it.
    const same = said !== null && (said === title || headingTitle(`# ${said}`) === title);
    return { title: same ? said : plain, markdown: lines.join('\n').trim(), ...more };
  }
  // No heading: the front matter's `title`, as an export written by liveknowledge before it wrote the heading, Hugo
  // and Obsidian say it (knowledgebase-import.md "Titles").
  return { title: said, markdown: lines.join('\n').trim(), ...more };
}

/** The `title:` of a page's front matter, unquoted; null when it has none or an empty one. */
export const frontMatterTitle = (front: readonly string[]): string | null =>
  frontMatterValue(front, 'title');

/** One top-level field of a page's front matter, unquoted; null when it has none or an empty one. */
function frontMatterValue(front: readonly string[], field: string): string | null {
  for (const line of front) {
    if (!line.startsWith(`${field}:`)) continue;
    let value = line.slice(field.length + 1).trim();
    if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
      try {
        value = String(JSON.parse(value));
      } catch {
        value = value.slice(1, -1);
      }
    } else if (value.length >= 2 && value.startsWith("'") && value.endsWith("'")) {
      value = value.slice(1, -1).replaceAll("''", "'");
    }
    return value.trim() || null;
  }
  return null;
}
