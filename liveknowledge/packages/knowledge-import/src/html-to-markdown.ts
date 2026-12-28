// An inert HTML element's content as Markdown (docs/specs/020-import-export/blueprints/knowledgebase-import.md
// "HTML to Markdown"), for Confluence's pages: headings, lists, tables, links, pictures, code macros as fenced code,
// info, note, warning and tip macros as quotes with a bold first word, user mentions as plain names. Anything else
// is its text. Scripts, styles and frames contribute nothing, and no attribute but an address or an alt is read.

const IGNORED = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'IFRAME', 'OBJECT', 'EMBED']);
const CONTAINERS = new Set([
  'DIV',
  'SECTION',
  'ARTICLE',
  'MAIN',
  'HEADER',
  'FOOTER',
  'ASIDE',
  'NAV',
  'FIGURE',
  'FIGCAPTION',
  'DETAILS',
  'SUMMARY',
  'FORM',
  'FIELDSET',
  'DL',
  'DT',
  'DD',
]);
const BLOCKS = new Set(['P', 'PRE', 'UL', 'OL', 'TABLE', 'BLOCKQUOTE', 'HR']);
const MARKS: Record<string, string> = {
  STRONG: '**',
  B: '**',
  EM: '*',
  I: '*',
  DEL: '~~',
  S: '~~',
};
const MACRO_WORDS: [suffix: string, word: string][] = [
  ['information', 'Info'],
  ['note', 'Note'],
  ['warning', 'Warning'],
  ['tip', 'Tip'],
];

const squash = (text: string): string => text.replace(/\s+/g, ' ').trim();

// A page's text is text, never Markdown: the characters that would mark it are escaped (`__init__`, `[draft]`, `C:\`),
// and a line opening as a heading, quote, list item or divider (`# of users`, `2. Second option`, `- not a list`) is
// escaped there, as the article writer does. Unescaped, the words were read again as marks and lost.
const escapeText = (text: string): string => text.replace(/[\\`*_~[\]]/g, '\\$&');
const escapeLineStart = (line: string): string =>
  line.replace(/^([#>+-]|\d+(?=[.)]))/, (mark: string) =>
    /\d/.test(mark) ? `${mark}\\` : `\\${mark}`,
  );

/** A code span round `text`: one more backtick than its longest run, padded when it starts or ends with one. */
function codeSpan(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const ticks = '`'.repeat(longest + 1);
  const pad = text.startsWith('`') || text.endsWith('`') ? ' ' : '';
  return `${ticks}${pad}${text}${pad}${ticks}`;
}

/** An address as a Markdown link target: nothing in it can end the target early. */
const encodeTarget = (address: string): string =>
  address
    .trim()
    .replace(
      /[ \t\n()<>]/g,
      (char) => `%${char.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`,
    );

// A picture as `inline` writes one: no bracket in its alt, no parenthesis or space in its address.
const PICTURE = /!\[[^[\]]*\]\([^()\s]+\)/g;

const isElement = (node: Node): node is Element => node.nodeType === 1;

function inline(node: Node): string {
  if (node.nodeType === 3) return escapeText(node.nodeValue!.replace(/\s+/g, ' '));
  if (!isElement(node) || IGNORED.has(node.tagName)) return '';
  const tag = node.tagName;
  const inner = (): string => [...node.childNodes].map(inline).join('');
  if (tag === 'BR') return ' ';
  if (tag === 'IMG') {
    const alt = squash(node.getAttribute('alt') ?? '');
    const address = node.getAttribute('src');
    // An emoticon is a glyph of Confluence's own, not a picture of the page's.
    if (!address || node.classList.contains('emoticon')) return alt;
    return `![${alt.replace(/[[\]]/g, '')}](${encodeTarget(address)})`;
  }
  if (tag === 'A') {
    // The words' own brackets are escaped (escapeText) and stay, as the scan reads them; only markup's would end the
    // words early. Pictures inside the link stand beside its words, or are its words when it has no others.
    const markup = squash(inner());
    const pictures = markup.match(PICTURE) ?? [];
    const text = squash(markup.replace(PICTURE, ' ')).replace(/(?<!\\)[[\]]/g, '');
    const address = node.getAttribute('href');
    const mention =
      node.classList.contains('user-mention') || node.classList.contains('confluence-userlink');
    if (pictures.length > 0 && !mention) {
      const words = text === '' ? pictures.pop()! : text;
      const link = address ? `[${words}](${encodeTarget(address)})` : words;
      return [...pictures, link].join(' ');
    }
    if (!address || mention || text === '') return text;
    return `[${text}](${encodeTarget(address)})`;
  }
  if (tag === 'CODE' || tag === 'TT') {
    const code = squash(node.textContent);
    return code === '' ? '' : codeSpan(code);
  }
  const mark = MARKS[tag];
  if (mark) {
    // A space at a mark's edge stays outside it (`Status:<strong> Done</strong>` keeps its space).
    const raw = inner();
    const text = squash(raw);
    if (text === '') return raw === '' ? '' : ' ';
    return `${/^\s/.test(raw) ? ' ' : ''}${mark}${text}${mark}${/\s$/.test(raw) ? ' ' : ''}`;
  }
  // A block inside a line (a paragraph in a list item or a table cell): its text, set apart.
  return tag === 'P' || tag === 'LI' || CONTAINERS.has(tag) ? ` ${inner()} ` : inner();
}

function fence(pre: Element): string {
  const params = pre.getAttribute('data-syntaxhighlighter-params') ?? '';
  const language =
    /brush:\s*([\w#+-]+)/.exec(params)?.[1] ??
    /(?:^|\s)language-([\w#+-]+)/.exec(
      `${pre.className} ${pre.firstElementChild?.className ?? ''}`,
    )?.[1] ??
    '';
  const code = pre.textContent.replace(/\n+$/, '');
  // One more than the longest run of backticks in it, so no line of the code closes the fence.
  const ticks = '`'.repeat(
    1 + (code.match(/`+/g) ?? []).reduce((most, run) => Math.max(most, run.length), 2),
  );
  return `${ticks}${language}\n${code}\n${ticks}`;
}

/** One list item's words, and the lines under them: its nested lists, and each code block and table where it stands,
 *  the words after one a paragraph of their own. Read as words, a step's commands ran together on one line. */
function listItem(item: Element, depth: number): { text: string; below: string[] } {
  const below: string[] = [];
  let text = '';
  // The words since the last code block or table; null while there has been none.
  let after: string | null = null;
  const flush = (): void => {
    const words = escapeLineStart(squash(after ?? ''));
    if (words !== '') below.push('', words, '');
    after = '';
  };
  const walk = (node: Node): void => {
    if (isElement(node)) {
      if (node.tagName === 'UL' || node.tagName === 'OL') {
        if (after !== null) flush();
        below.push(...list(node, depth + 1));
        return;
      }
      if (node.tagName === 'PRE') {
        flush();
        for (const line of fence(node).split('\n'))
          below.push(`${'    '.repeat(depth + 1)}${line}`);
        return;
      }
      if (node.tagName === 'TABLE') {
        flush();
        below.push('', ...table(node).split('\n'), '');
        return;
      }
      if (node.querySelector('pre, table')) {
        for (const child of node.childNodes) walk(child);
        return;
      }
    }
    if (after === null) text += inline(node);
    else after += inline(node);
  };
  for (const child of item.childNodes) walk(child);
  if (after !== null) flush();
  return { text: squash(text), below };
}

function list(el: Element, depth: number): string[] {
  const lines: string[] = [];
  let number = 0;
  for (const item of el.children) {
    if (item.tagName !== 'LI') continue;
    number++;
    const { text, below } = listItem(item, depth);
    // Confluence's task list: each task a to-do, a finished one ticked (it marks the item, and draws the box itself).
    const task = item.hasAttribute('data-inline-task-id')
      ? `[${item.classList.contains('checked') ? 'x' : ' '}] `
      : '';
    lines.push(
      `${'    '.repeat(depth)}${el.tagName === 'OL' ? `${number}.` : '-'} ${task}${text}`,
      ...below,
    );
  }
  return lines;
}

// A cell's Markdown with its bars escaped, as the article writer does (`cellMarkdown` in packages/article): the
// reader takes every `\|` as a literal bar and splits only on the others. A backslash is never escaped here:
// text's backslashes are escaped already (escapeText), and a code span's are literal and must stay one.
const cellMarkdown = (markdown: string): string => markdown.split('|').join('\\|');

// A cell's `colspan` or `rowspan`, held to what a table can be. A `rowspan` of 0 runs to the end of its row group.
const spanOf = (cell: Element, name: 'colspan' | 'rowspan', most: number): number => {
  const given = Number.parseInt(cell.getAttribute(name) ?? '1', 10);
  if (given === 0 && name === 'rowspan') return Infinity;
  return Math.min(most, Math.max(1, given || 1));
};

/** The table's rows, each cell under the column it stands in: one that spans columns or rows leaves the others it
 *  covers empty, so no cell after it moves under another heading. */
function gridOf(el: Element): string[][] {
  // How many more rows each column is covered for by a cell above.
  let covered: number[] = [];
  let group: Element | null = null;
  return [...el.querySelectorAll('tr')]
    .filter((row) => row.closest('table') === el)
    .map((row) => {
      const cells: string[] = [];
      // No cell runs down past its thead, tbody or tfoot.
      if (row.parentElement !== group) covered = [];
      group = row.parentElement;
      const under = covered.map((rows) => rows > 0);
      covered.forEach((rows, column) => (covered[column] = Math.max(0, rows - 1)));
      let column = 0;
      for (const cell of row.children) {
        while (under[column]) cells[column++] = '';
        const rows = spanOf(cell, 'rowspan', 500);
        cells[column] = cellMarkdown(squash(inline(cell)));
        for (let across = spanOf(cell, 'colspan', 20); across > 0; across--) {
          cells[column] ??= '';
          covered[column++] = rows - 1;
        }
      }
      return cells;
    });
}

function table(el: Element): string {
  const rows = gridOf(el);
  const width = Math.max(0, ...rows.map((row) => row.length));
  if (width === 0) return '';
  const line = (row: string[]): string =>
    `| ${Array.from({ length: width }, (_, column) => row[column] ?? '').join(' | ')} |`;
  const [header, ...body] = rows;
  return [line(header!), line(Array.from({ length: width }, () => '---')), ...body.map(line)].join(
    '\n',
  );
}

const quote = (blocks: string[]): string =>
  blocks.length === 0
    ? ''
    : blocks
        .join('\n\n')
        .split('\n')
        .map((line) => (line === '' ? '>' : `> ${line}`))
        .join('\n');

/** An info, note, warning or tip macro: a quote that opens with its kind in bold. */
function macro(el: Element, word: string): string {
  const blocks = blocksOf(el);
  const first = blocks[0];
  // Plain words join the bold word on its line; a list, a table, code or a heading starts under it.
  if (first !== undefined && /^[^#>|`\-\d]/.test(first)) blocks[0] = `**${word}** ${first}`;
  else blocks.unshift(`**${word}**`);
  return quote(blocks);
}

function macroWord(el: Element): string | null {
  if (!el.classList.contains('confluence-information-macro')) return null;
  const found = MACRO_WORDS.find(([suffix]) =>
    el.classList.contains(`confluence-information-macro-${suffix}`),
  );
  return found ? found[1] : 'Note';
}

function blocksOf(el: Element): string[] {
  const blocks: string[] = [];
  let run = '';
  const push = (block: string): void => {
    if (block !== '') blocks.push(block);
  };
  const flush = (): void => {
    push(escapeLineStart(squash(run)));
    run = '';
  };
  for (const child of el.childNodes) {
    if (!isElement(child)) {
      run += inline(child);
      continue;
    }
    const tag = child.tagName;
    if (IGNORED.has(tag)) continue;
    const heading = /^H([1-6])$/.exec(tag);
    const word = macroWord(child);
    if (!heading && !BLOCKS.has(tag) && !CONTAINERS.has(tag)) {
      run += inline(child);
      continue;
    }
    flush();
    if (heading) {
      const text = squash([...child.childNodes].map(inline).join(''));
      push(text === '' ? '' : `${'#'.repeat(Number(heading[1]))} ${text}`);
    } else if (tag === 'P')
      push(escapeLineStart(squash([...child.childNodes].map(inline).join(''))));
    else if (tag === 'PRE') push(fence(child));
    else if (tag === 'UL' || tag === 'OL') push(list(child, 0).join('\n'));
    else if (tag === 'TABLE') push(table(child));
    else if (tag === 'BLOCKQUOTE') push(quote(blocksOf(child)));
    else if (tag === 'HR') push('---');
    else if (word) push(macro(child, word));
    else blocks.push(...blocksOf(child));
  }
  flush();
  return blocks;
}

export function htmlToMarkdown(root: Element): string {
  return blocksOf(root).join('\n\n');
}
