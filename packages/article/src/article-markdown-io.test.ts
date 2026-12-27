import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import {
  MAX_ARTICLE_BLOCK_TEXT,
  normaliseRuns,
  type ArticleBlock,
  type ArticleFlow,
  type ArticleRun,
} from './article-flow';
import {
  ARTICLE_MARKDOWN_MAX,
  articleFromMarkdown,
  articleTitleOf,
  articleToMarkdown,
  articleWordCount,
} from './article-markdown-io';
import { parseInline, parseMarkdownBlocks } from './article-markdown';

// livedocuments/docs/specs/024-agents/pages-for-agents.md "write_article", "Reading: the pages view".

const blocksOf = (text: string, current?: ArticleFlow): ArticleBlock[] => {
  const out = articleFromMarkdown(text, current);
  if (!('blocks' in out)) throw new Error(JSON.stringify(out));
  return out.blocks;
};
// Blocks without their ids, to compare shapes.
const shape = (blocks: readonly ArticleBlock[]) =>
  blocks.map(({ id: _id, ...b }) => {
    void _id;
    return b;
  });

const zone = (id: string): ArticleBlock => ({
  id,
  type: 'zone',
  zone: 'object',
  width: 200,
  height: 120,
});

describe('Markdown into an article', () => {
  it('reads front matter as the title and subtitle, first', () => {
    const blocks = blocksOf(
      '---\ntitle: "Quarterly report"\nsubtitle: Q3, at a glance\nauthor: x\n---\n# Summary\nAll good.',
    );
    expect(shape(blocks)).toEqual([
      { type: 'paragraph', style: 'title', runs: [{ text: 'Quarterly report' }] },
      { type: 'paragraph', style: 'subtitle', runs: [{ text: 'Q3, at a glance' }] },
      { type: 'paragraph', style: 'h1', runs: [{ text: 'Summary' }] },
      { type: 'paragraph', runs: [{ text: 'All good.' }] },
    ]);
  });

  it('writes no title without front matter, and ignores empty fields', () => {
    expect(shape(blocksOf('Just text.'))).toEqual([
      { type: 'paragraph', runs: [{ text: 'Just text.' }] },
    ]);
    expect(shape(blocksOf('---\ntitle:\n---\nBody'))).toEqual([
      { type: 'paragraph', runs: [{ text: 'Body' }] },
    ]);
  });

  it('reads only fields as front matter: writing between two dividers at the top is kept', () => {
    const texts = (markdown: string) =>
      blocksOf(markdown).map((b) => ('runs' in b ? b.runs.map((r) => r.text).join('') : b.type));
    expect(texts('---\n\nRead this first.\n\n---\n\nThen this.')).toEqual([
      'divider',
      'Read this first.',
      'divider',
      'Then this.',
    ]);
    expect(texts('---\nRead this first.\n\nhttps://example.com\n\n---\nThen this.')).toEqual([
      'divider',
      'Read this first.',
      'https://example.com',
      'divider',
      'Then this.',
    ]);
    // Everything YAML writes in one is still front matter.
    expect(
      texts(
        '---\n# a note\ntitle: Plan\ntags:\n- ops\n  - more\n"a key": 1\nlist: [\n  a\n]\n\nurl: https://x.test\n---\nBody',
      ),
    ).toEqual(['Plan', 'Body']);
    expect(texts('---\n# only a note\n---\nBody')).toContain('only a note');
  });

  it('reads \\pagebreak lines as page breaks, never inside a code fence', () => {
    const blocks = blocksOf('One\n\n\\pagebreak\n\nTwo\n\n```\n\\pagebreak\n```');
    expect(shape(blocks)).toEqual([
      { type: 'paragraph', runs: [{ text: 'One' }] },
      { type: 'pageBreak' },
      { type: 'paragraph', runs: [{ text: 'Two' }] },
      { type: 'code', text: '\\pagebreak' },
    ]);
  });

  it('keeps a zone where its line is, drops the zones left out, refuses an unknown one', () => {
    const current: ArticleFlow = { blocks: [zone('z-1'), zone('z-2')] };
    const out = articleFromMarkdown('Before\n\n[zone z-2]\n\nAfter\n\n[zone z-2]', current);
    if (!('blocks' in out)) throw new Error('unexpected');
    expect(out.blocks.map((b) => b.type)).toEqual(['paragraph', 'zone', 'paragraph']);
    expect(out.blocks[1]).toBe(current.blocks[1]);
    expect(out.keptZones).toEqual(['z-2']);
    expect(out.droppedZones).toEqual(['z-1']);
    expect(articleFromMarkdown('[zone z-9]', current)).toEqual({ unknownZone: 'z-9' });
    expect(articleFromMarkdown('```\n[zone z-9]\n```', current)).toMatchObject({ keptZones: [] });
  });

  it('gives every block a fresh, distinct id', () => {
    const blocks = blocksOf('---\ntitle: T\n---\nA\n\n\\pagebreak\n\nB\n\n- c\n- d');
    expect(new Set(blocks.map((b) => b.id)).size).toBe(blocks.length);
  });
});

// CommonMark's closing sequence: `# Title #` is a heading "Title", and a heading ending in ` #` is written escaped.
describe("a heading's closing #s", () => {
  it('drops a closing sequence, keeps an escaped or joined one', () => {
    const texts = (md: string) =>
      blocksOf(md).map((b) => ('runs' in b ? b.runs.map((r) => r.text).join('') : b.type));
    expect(texts('# Title #\n\n## Sub ##   \n\n### foo \\###\n\n# C#\n\n# #')).toEqual([
      'Title',
      'Sub',
      'foo ###',
      'C#',
      '',
    ]);
  });

  it('writes a heading ending in a # run so it reads back whole', () => {
    for (const text of ['Learn C #', '###', 'Notes ##']) {
      const block: ArticleBlock = { id: 'h', type: 'paragraph', style: 'h2', runs: [{ text }] };
      expect(shape(blocksOf(articleToMarkdown({ blocks: [block] })))).toEqual([
        { type: 'paragraph', style: 'h2', runs: [{ text }] },
      ]);
    }
  });
});

describe('a line break in a paragraph', () => {
  const roundTrip = (block: ArticleBlock) =>
    shape(blocksOf(articleToMarkdown({ blocks: [block] })));

  it('is written as a backslash hard break and reads back as a break', () => {
    const block: ArticleBlock = {
      id: 'p',
      type: 'paragraph',
      runs: [
        { text: 'Jordan Blake\n' },
        { text: 'Harbour', b: true },
        { text: ' Coffee\n# Bristol\n\n1. BS8' },
      ],
    };
    expect(articleToMarkdown({ blocks: [block] })).toBe(
      'Jordan Blake\\\n**Harbour** Coffee\\\n\\# Bristol\\\n\\\n1\\. BS8\n',
    );
    expect(roundTrip(block)).toEqual([{ type: 'paragraph', runs: block.runs }]);
  });

  it('keeps a line of equals signs as words, never the line above it as a heading', () => {
    const block: ArticleBlock = { id: 'p', type: 'paragraph', runs: [{ text: 'Totals\n=====' }] };
    expect(articleToMarkdown({ blocks: [block] })).toBe('Totals\\\n\\=====\n');
    expect(roundTrip(block)).toEqual([{ type: 'paragraph', runs: block.runs }]);
  });

  // A break at the edge of a bold run was written inside its marks (`**Note:\\` then `**more`): the marks read back
  // as literal asterisks, and one opening a line after the break (`*  x`) read back as a list item.
  it('keeps a break at the edge of a marked run outside its marks', () => {
    const block: ArticleBlock = {
      id: 'p',
      type: 'paragraph',
      runs: [
        { text: 'Note:\n', b: true },
        { text: 'more ' },
        { text: '\nlean', i: true },
        { text: ' and ' },
        { text: 'end\n  ', i: true },
        { text: 'x' },
        { text: '\nlinked', href: 'https://x.dev' },
      ],
    };
    const md = articleToMarkdown({ blocks: [block] });
    expect(md).toBe(
      '**Note:**\\\nmore&#32;\\\n*lean* and *end*\\\n&#32;&#32;x\\\n[linked](https://x.dev)\n',
    );
    expect(roundTrip(block)).toEqual([
      {
        type: 'paragraph',
        runs: [
          { text: 'Note:', b: true },
          { text: '\nmore \n' },
          { text: 'lean', i: true },
          { text: ' and ' },
          { text: 'end', i: true },
          { text: '\n  x\n' },
          { text: 'linked', href: 'https://x.dev' },
        ],
      },
    ]);
  });

  it('drops a break at the paragraph end, and keeps a heading on one line', () => {
    expect(
      articleToMarkdown({
        blocks: [
          { id: 'a', type: 'paragraph', runs: [{ text: 'end\n\n' }] },
          { id: 'b', type: 'paragraph', style: 'h2', runs: [{ text: 'a\nb' }] },
          { id: 'c', type: 'list', list: 'bullet', runs: [{ text: 'c\n' }] },
        ],
      }),
    ).toBe('end\n\n## a b\n\n- c\n');
  });
});

// Work Tracker #390: a quote and a list item keep their line breaks through a round trip.
describe('a line break in a quote or a list item', () => {
  const roundTrip = (blocks: ArticleBlock[]) => shape(blocksOf(articleToMarkdown({ blocks })));

  it('writes a quote line by line, each its own `> `, and reads it back as one quote', () => {
    const quote: ArticleBlock = {
      id: 'q',
      type: 'paragraph',
      style: 'quote',
      runs: [
        { text: 'Roses are red,\n' },
        { text: 'violets', i: true },
        { text: ' are blue\n\n- Anon' },
      ],
    };
    expect(articleToMarkdown({ blocks: [quote] })).toBe(
      '> Roses are red,\\\n> *violets* are blue\\\n> \\\n> \\- Anon\n',
    );
    expect(roundTrip([quote])).toEqual([{ type: 'paragraph', style: 'quote', runs: quote.runs }]);
  });

  it('writes a list that skips levels as it nests, and reads back what it wrote', () => {
    const item = (id: string, level: number): ArticleBlock => ({
      id,
      type: 'list',
      list: 'bullet',
      ...(level ? { level } : {}),
      runs: [{ text: id }],
    });
    const written = articleToMarkdown({
      blocks: [item('a', 0), item('b', 3), item('c', 4), item('d', 1), item('e', 0)],
    });
    expect(written).toBe('- a\n  - b\n    - c\n  - d\n- e\n');
    const levels = parseMarkdownBlocks(written).map((b) =>
      b.type === 'list' ? (b.level ?? 0) : -1,
    );
    expect(levels).toEqual([0, 1, 2, 1, 0]);
    // A first item deeper than one level in would be a code block.
    expect(articleToMarkdown({ blocks: [item('a', 3), item('b', 4)] })).toBe('  - a\n    - b\n');
  });

  it('writes a list item on lines indented under its text, at any level and marker', () => {
    const items: ArticleBlock[] = [
      { id: 'a', type: 'list', list: 'bullet', runs: [{ text: 'Harbour Coffee\n1 Quay St' }] },
      { id: 'b', type: 'list', list: 'numbered', level: 1, runs: [{ text: 'one\n# two' }] },
      { id: 'c', type: 'list', list: 'todo', checked: true, runs: [{ text: 'buy\nmilk' }] },
    ];
    expect(articleToMarkdown({ blocks: items })).toBe(
      '- Harbour Coffee\\\n  1 Quay St\n  1. one\\\n     \\# two\n- [x] buy\\\n      milk\n',
    );
    expect(roundTrip(items)).toEqual(shape(items));
  });

  it('reads CommonMark hard breaks written by others: two spaces, or a backslash', () => {
    expect(shape(blocksOf('> one  \n> two\n\n- three  \n  four\\\n  five\n'))).toEqual([
      { type: 'paragraph', style: 'quote', runs: [{ text: 'one\ntwo' }] },
      { type: 'list', list: 'bullet', runs: [{ text: 'three\nfour\nfive' }] },
    ]);
  });

  it('keeps `>` lines with no break apart, and never carries an item into a block of its own', () => {
    expect(shape(blocksOf('> a\n> b\\\n\n- c\\\n- d\\\n## e\n- f\\'))).toEqual([
      { type: 'paragraph', style: 'quote', runs: [{ text: 'a' }] },
      // A break with no `>` line after it is no break: the backslash stays.
      { type: 'paragraph', style: 'quote', runs: [{ text: 'b\\' }] },
      { type: 'list', list: 'bullet', runs: [{ text: 'c\\' }] },
      { type: 'list', list: 'bullet', runs: [{ text: 'd\\' }] },
      { type: 'paragraph', style: 'h2', runs: [{ text: 'e' }] },
      { type: 'list', list: 'bullet', runs: [{ text: 'f\\' }] },
    ]);
  });

  it('reads a long run of broken quote and item lines in budget', () => {
    const spaces = ' '.repeat(20_000);
    const quote = Array.from({ length: 2_000 }, () => `> x${spaces.slice(0, 9)}`).join('\n');
    const item = `- y${spaces}\n  ${'\\'.repeat(20_001)}\n  z`;
    let out: ArticleBlock[] = [];
    const took = cpuMsOf(() => {
      // The reader itself: a write refuses a paragraph this long before reading it (tooLong).
      out = [...parseMarkdownBlocks(quote), ...parseMarkdownBlocks(item)];
    });
    expect(out.map((b) => b.type)).toEqual(['paragraph', 'list']);
    // Measured under 10 ms: each line is scanned back from its end once.
    expect(took).toBeLessThan(cpuBudgetMs(250));
  });
});

describe('a written article read back', () => {
  // Code holding two backticks is fenced with three; opening a paragraph, its line read as a code block's fence, and
  // the writing after it went into the code.
  it('keeps a paragraph that opens with code fenced by three backticks', () => {
    const blocks = [
      {
        id: 'p',
        type: 'paragraph' as const,
        runs: [{ text: 'a``b', code: true as const }, { text: ' then' }],
      },
      { id: 'h', type: 'paragraph' as const, style: 'h2' as const, runs: [{ text: 'Next' }] },
    ];
    const md = articleToMarkdown({ blocks });
    expect(md.startsWith('```a``b```')).toBe(true);
    const back = articleFromMarkdown(md);
    expect('blocks' in back && back.blocks.map(({ id: _, ...b }) => b)).toEqual(
      blocks.map(({ id: _, ...b }) => b),
    );
  });

  it('keeps text that is bold and italic at once', () => {
    const runs = [
      { text: 'a ' },
      { text: 'both', b: true as const, i: true as const },
      { text: ' end' },
    ];
    const back = articleFromMarkdown(
      articleToMarkdown({ blocks: [{ id: 'p', type: 'paragraph', runs }] }),
    );
    expect(
      'blocks' in back && back.blocks.map((b) => (b.type === 'paragraph' ? b.runs : null)),
    ).toEqual([runs]);
  });

  // A link's edge space was written outside its brackets (`[world](…) next`), so it left the link on a round trip.
  it("keeps a link's edge spaces inside the link", () => {
    const runs = [
      { text: 'see' },
      { text: ' world ', href: 'https://x.dev' },
      { text: 'and', b: true as const },
      { text: ' bold ', b: true as const, href: 'https://y.dev' },
      { text: 'next' },
    ];
    const md = articleToMarkdown({ blocks: [{ id: 'p', type: 'paragraph', runs }] });
    // Bold over both runs is one span, the link inside it: its spaces stay bold, as written.
    expect(md).toBe('see[ world ](https://x.dev)**and[ bold ](https://y.dev)**next\n');
    const back = articleFromMarkdown(md);
    expect(
      'blocks' in back && back.blocks.map((b) => (b.type === 'paragraph' ? b.runs : null)),
    ).toEqual([runs]);
  });

  // A heading's line break at the edge of a bold run was written raw, so the heading ended there and the text after it
  // read back as a paragraph of its own.
  it("keeps a heading whole when a marked run's edge holds a line break", () => {
    const md = articleToMarkdown({
      blocks: [
        {
          id: 'h',
          type: 'paragraph',
          style: 'h2',
          runs: [{ text: 'Title\n', b: true }, { text: 'more' }],
        },
      ],
    });
    expect(md).toBe('## **Title** more\n');
    const back = articleFromMarkdown(md);
    expect('blocks' in back && back.blocks.length).toBe(1);
  });

  it('keeps inline code holding backticks, backslashes and edge spaces', () => {
    for (const code of ['a`b', '``x', '`', 'x`', 'a ``` b', 'a\\*b \\`', ' padded ', '  ']) {
      const runs = [{ text: 'see ' }, { text: code, code: true as const }, { text: ' end' }];
      const back = articleFromMarkdown(
        articleToMarkdown({ blocks: [{ id: 'p', type: 'paragraph', runs }] }),
      );
      expect(
        'blocks' in back && back.blocks.map((b) => (b.type === 'paragraph' ? b.runs : null)),
        JSON.stringify(code),
      ).toEqual([runs]);
    }
  });

  const roundTrip = (blocks: ArticleBlock[]) => shape(blocksOf(articleToMarkdown({ blocks })));

  it('keeps a code block holding fence lines whole, and the text after it', () => {
    const blocks: ArticleBlock[] = [
      { id: 'c', type: 'code', text: 'Write:\n```js\nlet a;\n```\n````\nend' },
      { id: 'p', type: 'paragraph', runs: [{ text: 'after' }] },
    ];
    expect(roundTrip(blocks)).toEqual(shape(blocks));
    // A fence closes only on a line of backticks alone, at least as many as opened it.
    expect(shape(blocksOf('```\na\n```js\nb\n```'))).toEqual([
      { type: 'code', text: 'a\n```js\nb' },
    ]);
  });

  it("keeps a fenced code block's language through import and export", () => {
    // The opening fence's first info word is the language; the rest of the info string is not kept.
    expect(shape(blocksOf('```js title="a"\nlet a;\n```'))).toEqual([
      { type: 'code', text: 'let a;', lang: 'js' },
    ]);
    const blocks: ArticleBlock[] = [
      { id: 'c', type: 'code', text: 'let a;', lang: 'js' },
      { id: 'd', type: 'code', text: 'x\n```py\ny', lang: 'c++' },
      { id: 'e', type: 'code', text: 'plain' },
    ];
    const markdown = articleToMarkdown({ blocks });
    expect(markdown).toContain('```js\nlet a;\n```');
    expect(markdown).toContain('````c++\n');
    expect(markdown).toContain('```\nplain\n```');
    expect(roundTrip(blocks)).toEqual(shape(blocks));
    // A word that is no language name (too long, or holding other characters) is dropped, the code kept.
    expect(shape(blocksOf(`\`\`\`${'a'.repeat(33)}\nx\n\`\`\`\n\n\`\`\`<b>\ny\n\`\`\``))).toEqual([
      { type: 'code', text: 'x' },
      { type: 'code', text: 'y' },
    ]);
  });

  it('keeps a link whose address holds parentheses', () => {
    const href = 'https://en.wikipedia.org/wiki/Mercury_(planet)';
    const blocks: ArticleBlock[] = [
      { id: 'p', type: 'paragraph', runs: [{ text: 'Mercury', href }, { text: ' tail' }] },
    ];
    expect(roundTrip(blocks)).toEqual(shape(blocks));
  });

  it('keeps a link whose address holds a space, the space percent-encoded', () => {
    const blocks: ArticleBlock[] = [
      {
        id: 'p',
        type: 'paragraph',
        runs: [{ text: 'Notes', href: 'https://example.com/my notes\tdraft' }],
      },
    ];
    const markdown = articleToMarkdown({ blocks });
    expect(markdown).toBe('[Notes](https://example.com/my%20notes%09draft)\n');
    expect(roundTrip(blocks)).toEqual([
      {
        type: 'paragraph',
        runs: [{ text: 'Notes', href: 'https://example.com/my%20notes%09draft' }],
      },
    ]);
  });

  it("keeps inline code's link, bold and edge spaces", () => {
    const blocks: ArticleBlock[] = [
      {
        id: 'p',
        type: 'paragraph',
        runs: [
          { text: 'npm i', code: true, href: 'https://npmjs.com' },
          { text: ' then ' },
          { text: ' run ', code: true, b: true },
        ],
      },
    ];
    expect(roundTrip(blocks)).toEqual(shape(blocks));
  });

  it('keeps a title in quotes', () => {
    for (const title of ['"Quoted"', "'Single'", '"Mixed\'']) {
      const blocks: ArticleBlock[] = [
        { id: 't', type: 'paragraph', style: 'title', runs: [{ text: title }] },
      ];
      expect(roundTrip(blocks), title).toEqual(shape(blocks));
    }
  });

  it('keeps an opening divider, and what follows it, out of front matter', () => {
    const blocks: ArticleBlock[] = [
      { id: 'd1', type: 'divider' },
      { id: 'p', type: 'paragraph', runs: [{ text: 'Hello' }] },
      { id: 'd2', type: 'divider' },
      { id: 'q', type: 'paragraph', runs: [{ text: 'World' }] },
    ];
    expect(roundTrip(blocks)).toEqual(shape(blocks));
  });

  it("keeps a title's literal footnote marker and backslashes, beside a real footnote", () => {
    for (const text of ['See [^1]', 'a\\', 'C:\\docs\\[x]', '\\\\']) {
      const blocks: ArticleBlock[] = [
        {
          id: 't',
          type: 'paragraph',
          style: 'title',
          runs: [{ text }, { text: '*', fn: 'A note' }],
        },
        { id: 'p', type: 'paragraph', runs: [{ text: 'Body' }] },
      ];
      expect(roundTrip(blocks), text).toEqual(shape(blocks));
    }
    // A hand-written title's reference still reads as one.
    expect(shape(blocksOf('---\ntitle: Report[^n]\n---\n\nBody\n\n[^n]: Note\n'))[0]).toEqual({
      type: 'paragraph',
      style: 'title',
      runs: [{ text: 'Report' }, { text: '*', fn: 'Note' }],
    });
  });

  it('keeps the edge spaces of a paragraph, a heading, a quote and a list item', () => {
    const blocks: ArticleBlock[] = [
      { id: 'p', type: 'paragraph', runs: [{ text: '    indented\n  and broken  ' }] },
      { id: 'h', type: 'paragraph', style: 'h2', runs: [{ text: '  Heading' }] },
      { id: 'q', type: 'paragraph', style: 'quote', runs: [{ text: '  quoted ' }] },
      { id: 'l', type: 'list', list: 'bullet', runs: [{ text: '  item' }] },
      { id: 's', type: 'paragraph', runs: [{ text: '  ' }] },
      { id: 'r', type: 'paragraph', runs: [{ text: 'a literal &#32; stays' }] },
    ];
    expect(roundTrip(blocks)).toEqual(shape(blocks));
    // Written spaces count once toward a block's length, so a block that fits still fits read back.
    const wide: ArticleBlock[] = [
      {
        id: 'w',
        type: 'paragraph',
        runs: [{ text: `${' '.repeat(MAX_ARTICLE_BLOCK_TEXT - 2)}x` }],
      },
    ];
    expect(roundTrip(wide)).toEqual(shape(wide));
    // Inline code keeps a reference as written, as CommonMark does.
    expect(parseInline('`&#32;` &#32;x')).toEqual([{ text: '&#32;', code: true }, { text: '  x' }]);
  });
});

describe('a Markdown table', () => {
  const cellsOf = (b: ArticleBlock) =>
    b.type === 'table' ? b.rows.map((r) => r.cells.map((c) => c.map((x) => x.text).join(''))) : [];

  it('is a table block, its header line the header row; never inside a code fence', () => {
    const blocks = blocksOf(
      'Before\n\n| Method | Safe |\n| --- | :---: |\n| GET | yes |\n| POST | no |\n\nAfter\n\n```\n| a | b |\n|---|---|\n```',
    );
    expect(blocks.map((b) => b.type)).toEqual(['paragraph', 'table', 'paragraph', 'code']);
    const table = blocks[1]!;
    expect(table.type === 'table' && table.header).toBe(true);
    expect(cellsOf(table)).toEqual([
      ['Method', 'Safe'],
      ['GET', 'yes'],
      ['POST', 'no'],
    ]);
  });

  it('takes a rule with or without outer pipes and alignment colons, and nothing else', () => {
    const tables = (rule: string) =>
      blocksOf(`| a | b |\n${rule}\n| 1 | 2 |`).filter((b) => b.type === 'table').length;
    for (const rule of ['|---|---|', '  | :--- | ---: |  ', ':---: | ---', '|----|'])
      expect(tables(rule), rule).toBe(1);
    for (const rule of ['| -- | --- |', '|---||', '||', '| --- | a |', '| :-:- |', '|', ''])
      expect(tables(rule), rule).toBe(0);
  });

  it('reads an empty header line as no header row, and keeps marks, bars and line breaks in cells', () => {
    const [table] = blocksOf('|  |  |\n|---|---|\n| **a** \\| b | one<br>two |');
    expect(table?.type === 'table' && table.header).toBeUndefined();
    if (table?.type !== 'table') throw new Error('no table');
    expect(table.rows).toHaveLength(1);
    expect(table.rows[0]!.cells[0]).toEqual([{ text: 'a', b: true }, { text: ' | b' }]);
    expect(table.rows[0]!.cells[1]).toEqual([{ text: 'one\ntwo' }]);
  });

  it('pads ragged rows to the widest', () => {
    const [table] = blocksOf('| a | b | c |\n|---|---|---|\n| 1 |');
    expect(cellsOf(table!)).toEqual([
      ['a', 'b', 'c'],
      ['1', '', ''],
    ]);
  });

  it('keeps a long table whole rather than refusing it as a long paragraph', () => {
    const row = `| ${'x'.repeat(90)} | y |`;
    const text = ['| a | b |', '|---|---|', ...Array.from({ length: 300 }, () => row)].join('\n');
    const out = articleFromMarkdown(text);
    expect('blocks' in out).toBe(true);
  });

  it('is written back as a pipe table and reads back the same', () => {
    const blocks = blocksOf(
      '| Name | Notes |\n|---|---|\n| [site](https://example.com) | a \\| b<br>c |\n| *x* | |',
    );
    const md = articleToMarkdown({ blocks });
    expect(md).toContain('| Name | Notes |\n| --- | --- |\n');
    expect(md).toContain('a \\| b<br>c');
    const back = blocksOf(md)[0]!;
    expect(cellsOf(back)).toEqual(cellsOf(blocks[0]!));
    expect(back.type === 'table' && back.rows[1]!.cells[0]).toEqual([
      { text: 'site', href: 'https://example.com' },
    ]);
  });

  // A cell's line break is written `<br>`, so a cell whose text says `<br>` (a table of HTML tags) read back as a
  // line break, its words gone.
  it('keeps a cell whose text says <br> as those words', () => {
    const table: ArticleBlock = {
      id: 't',
      type: 'table',
      cols: [{ id: 'a', w: 100 }],
      rows: [
        { id: 'r', cells: [[{ text: 'Use <br> or <BR/>\nfor a break, \\' }, { text: '\nend' }]] },
      ],
    };
    const md = articleToMarkdown({ blocks: [table] });
    expect(md).toContain('| Use \\<br> or \\<BR/><br>for a break, \\\\<br>end |');
    expect(cellsOf(blocksOf(md)[0]!)).toEqual([['Use <br> or <BR/>\nfor a break, \\\nend']]);
  });

  // Code is code: a `<br>` in a code span in a cell (a table of HTML tags) read back as a line break inside the code.
  it('keeps <br> in a cell’s code as code', () => {
    const [table] = blocksOf('| Tag | Does |\n|---|---|\n| `<br>` | breaks<br>a line |');
    expect(table?.type === 'table' && table.rows[1]!.cells).toEqual([
      [{ text: '<br>', code: true }],
      [{ text: 'breaks\na line' }],
    ]);
    const md = articleToMarkdown({ blocks: [table!] });
    expect(md).toContain('| `<br>` | breaks<br>a line |');
    const back = blocksOf(md)[0]!;
    expect(back.type === 'table' && back.rows.map((r) => r.cells)).toEqual(
      table?.type === 'table' && table.rows.map((r) => r.cells),
    );
  });

  it('writes a table with no header row with an empty header line', () => {
    const [table] = blocksOf('|  |  |\n|---|---|\n| 1 | 2 |');
    const md = articleToMarkdown({ blocks: [table!] });
    expect(md).toBe('|  |  |\n| --- | --- |\n| 1 | 2 |\n');
    expect(cellsOf(blocksOf(md)[0]!)).toEqual([['1', '2']]);
  });

  it('counts its cells as words', () => {
    expect(
      articleWordCount({ blocks: blocksOf('| one two | three |\n|---|---|\n| four | |') }),
    ).toBe(4);
  });
});

describe('a contents line', () => {
  it('reads [TOC] as a contents block, its depth from [TOC 1] or [TOC 2], and writes it back', () => {
    const blocks = blocksOf('[TOC]\n\n[TOC 2]\n\n[TOC 1]\n\n[TOC 3]');
    expect(shape(blocks)).toEqual([
      { type: 'toc' },
      { type: 'toc', depth: 2 },
      { type: 'toc', depth: 1 },
      { type: 'paragraph', runs: [{ text: '[TOC 3]' }] },
    ]);
    expect(articleToMarkdown({ blocks: blocks.slice(0, 3) })).toBe('[TOC]\n\n[TOC 2]\n\n[TOC 1]\n');
  });
});

describe('a paragraph too long for a block', () => {
  it('is refused rather than cut, a blank line resetting the count', () => {
    const half = 'x'.repeat(MAX_ARTICLE_BLOCK_TEXT / 2 + 10);
    expect(articleFromMarkdown(`${half}\n${half}`)).toEqual({ tooLong: true });
    expect('blocks' in articleFromMarkdown(`${half}\n\n${half}`)).toBe(true);
  });
});

describe('Markdown escapes', () => {
  it('reads an escaped mark as its character', () => {
    expect(parseInline('2 \\* 3 = 6 and \\_x\\_ and \\[y\\]')).toEqual([
      { text: '2 * 3 = 6 and _x_ and [y]' },
    ]);
    expect(parseInline('**bold \\*star\\***')).toEqual([{ text: 'bold *star*', b: true }]);
    expect(parseInline('[a\\]b](https://x.dev/\\(1\\))')).toEqual([
      { text: 'a]b', href: 'https://x.dev/(1)' },
    ]);
  });
});

describe('an article as Markdown', () => {
  const flow: ArticleFlow = {
    blocks: [
      { id: '1', type: 'paragraph', style: 'title', runs: [{ text: 'Brief' }] },
      { id: '2', type: 'paragraph', style: 'subtitle', runs: [{ text: 'Why and how' }] },
      { id: '3', type: 'paragraph', style: 'h1', runs: [{ text: 'Goals' }] },
      {
        id: '4',
        type: 'paragraph',
        runs: [
          { text: 'Ship ' },
          { text: 'fast', b: true },
          { text: ', ' },
          { text: 'calmly', i: true },
          { text: ' and ' },
          { text: 'docs', href: 'https://x.dev' },
          { text: ' with ' },
          { text: 'a*b', code: true },
        ],
      },
      { id: '5', type: 'list', list: 'bullet', runs: [{ text: 'One' }] },
      { id: '6', type: 'list', list: 'bullet', level: 1, runs: [{ text: 'Nested' }] },
      { id: '7', type: 'list', list: 'numbered', runs: [{ text: 'First' }] },
      { id: '8', type: 'list', list: 'numbered', runs: [{ text: 'Second' }] },
      { id: '9', type: 'list', list: 'todo', checked: true, runs: [{ text: 'Done' }] },
      { id: '10', type: 'list', list: 'todo', runs: [{ text: 'Open' }] },
      { id: '11', type: 'paragraph', style: 'quote', runs: [{ text: 'A plan is a guess.' }] },
      { id: '12', type: 'code', text: 'const a = 1;' },
      { id: '13', type: 'divider' },
      { id: '14', type: 'pageBreak' },
      zone('z-1'),
      { id: '15', type: 'paragraph', style: 'h2', runs: [{ text: 'Sub' }] },
      { id: '16', type: 'paragraph', style: 'h3', runs: [{ text: 'Subsub' }] },
      {
        id: '17',
        type: 'paragraph',
        runs: [{ text: '# not a heading, - not a list, 1. not numbered' }],
      },
      { id: '18', type: 'list', list: 'bullet', runs: [{ text: '- dash first', s: true }] },
    ],
  };

  it('prints front matter, blocks and zones in the form write_article takes', () => {
    const md = articleToMarkdown(flow);
    expect(md.startsWith('---\ntitle: Brief\nsubtitle: Why and how\n---\n\n# Goals\n')).toBe(true);
    expect(md).toContain('Ship **fast**, *calmly* and [docs](https://x.dev) with `a*b`');
    expect(md).toContain(
      '- One\n  - Nested\n1. First\n2. Second\n- [x] Done\n- [ ] Open\n\n> A plan',
    );
    expect(md).toContain(
      '```\nconst a = 1;\n```\n\n---\n\n\\pagebreak\n\n[zone z-1]\n\n## Sub\n\n### Subsub',
    );
    expect(md).toContain('\\# not a heading');
    expect(md.endsWith('\n')).toBe(true);
  });

  it('reads back block for block', () => {
    const back = blocksOf(articleToMarkdown(flow), flow);
    expect(shape(back)).toEqual(shape(flow.blocks));
  });

  it("prints an empty article as nothing, and a quote's line break as a hard break", () => {
    expect(articleToMarkdown({ blocks: [] })).toBe('');
    expect(
      articleToMarkdown({
        blocks: [{ id: 'a', type: 'paragraph', style: 'quote', runs: [{ text: 'a\nb' }] }],
      }),
    ).toBe('> a\\\n> b\n');
  });

  it('counts words and names the article by its title, else its first heading', () => {
    expect(articleWordCount(flow)).toBeGreaterThan(20);
    expect(articleTitleOf(flow)).toBe('Brief');
    expect(articleTitleOf({ blocks: [flow.blocks[2]!] })).toBe('Goals');
    expect(articleTitleOf({ blocks: [] })).toBe('Untitled');
  });
});

describe('worst case', () => {
  it(`reads ${ARTICLE_MARKDOWN_MAX.toLocaleString('en')} characters of Markdown in budget`, () => {
    const para =
      'Some **bold** words, *some italic* and a [link](https://x.dev), then `code` and more text. ';
    const lines: string[] = [];
    let size = 0;
    for (let i = 0; size < ARTICLE_MARKDOWN_MAX; i++) {
      const line = i % 10 === 0 ? `## Heading ${i}` : i % 3 === 0 ? `- ${para}` : para;
      lines.push(line, '');
      size += line.length + 2;
    }
    const text = lines.join('\n').slice(0, ARTICLE_MARKDOWN_MAX);
    let blocks: ReturnType<typeof blocksOf> = [];
    const took = cpuMsOf(() => {
      blocks = blocksOf(text);
    });
    expect(blocks.length).toBeGreaterThan(1000);
    // Measured 77 to 346 ms of wall time on a loaded machine; CPU time, so load never fails it.
    expect(took).toBeLessThan(cpuBudgetMs(1000));
  });

  it('reads a block of unclosed backtick fences in budget', () => {
    // Every fence length up to 190, none closed: each fence scans the rest of the line once.
    const line = Array.from({ length: 190 }, (_, i) => '`'.repeat(i + 1) + 'x').join('');
    const took = cpuMsOf(() => parseInline(line));
    // Measured 3 ms.
    expect(took).toBeLessThan(cpuBudgetMs(250));
  });

  it('writes and reads inline code of a long run of spaces in budget', () => {
    const code = ' ' + '!'.repeat(15_000) + ' !';
    let back: ReturnType<typeof articleFromMarkdown> = { error: '' } as never;
    const took = cpuMsOf(() => {
      back = articleFromMarkdown(
        articleToMarkdown({
          blocks: [{ id: 'p', type: 'paragraph', runs: [{ text: code, code: true }] }],
        }),
      );
    });
    // CodeQL's case for the edge-space check this replaced: quadratic as a regex.
    expect(took).toBeLessThan(cpuBudgetMs(250));
    expect('blocks' in back).toBe(true);
  });

  it('stays linear on a long run of spaces (no regex backtracking)', () => {
    const spaces = ' '.repeat(50_000);
    let md = '';
    let out: ReturnType<typeof articleFromMarkdown> = { error: '' } as never;
    const took = cpuMsOf(() => {
      md = articleToMarkdown({
        blocks: [{ id: 'p', type: 'paragraph', runs: [{ text: `${spaces}x${spaces}y`, b: true }] }],
      });
      out = articleFromMarkdown(`| a | b |\n|${spaces}x\n| 1 | 2 |`);
    });
    expect(md).toBe(`${'&#32;'.repeat(spaces.length)}**x${spaces}y**\n`);
    // Not a table rule, so the line stays a paragraph, then refused as longer than a block takes.
    expect('blocks' in out).toBe(false);
    // Measured under 5 ms; the quadratic regexes this guards took about 3 s each.
    expect(took).toBeLessThan(cpuBudgetMs(250));
  });
});

describe('code fences on import', () => {
  it('reads a ~~~ fence as code, closed only by tildes', () => {
    expect(shape(blocksOf('~~~python\n# comment\nx = 1\n```\n- y\n~~~\nAfter'))).toEqual([
      { type: 'code', lang: 'python', text: '# comment\nx = 1\n```\n- y' },
      { type: 'paragraph', runs: [{ text: 'After' }] },
    ]);
    // A backtick fence is not closed by tildes.
    expect(shape(blocksOf('```\na\n~~~\nb\n```'))).toEqual([{ type: 'code', text: 'a\n~~~\nb' }]);
  });

  it('keeps every line of code longer than a block holds, in blocks that each fit', () => {
    // Counted as one paragraph it was refused without blank lines; with them it read in whole and was cut to
    // 20,000 characters when the article was stored.
    for (const gap of [1_000, 10]) {
      const code = Array.from({ length: 1_000 }, (_, i) =>
        i % gap === gap - 1 ? '' : `line ${i} of the listing, long enough`,
      ).join('\n');
      const blocks = blocksOf(`\`\`\`js\n${code}\n\`\`\``);
      expect(blocks.every((b) => b.type === 'code' && b.lang === 'js')).toBe(true);
      expect(blocks.length).toBeGreaterThan(1);
      const texts = blocks.map((b) => (b.type === 'code' ? b.text : ''));
      expect(texts.every((t) => t.length <= MAX_ARTICLE_BLOCK_TEXT)).toBe(true);
      expect(texts.join('\n')).toBe(code);
    }
  });
});

// Runs that differ only in what Markdown does not write (a highlight, a colour, a margin note) are written as one.
describe('neighbouring runs with the same marks', () => {
  it('writes part-highlighted code as one span, so no backticks land in its text', () => {
    const block: ArticleBlock = {
      id: 'p',
      type: 'paragraph',
      runs: [
        { text: 'Run ' },
        { text: 'npm', code: true },
        { text: ' install', code: true, hl: '#fef08a' },
        { text: ' first' },
      ],
    };
    const md = articleToMarkdown({ blocks: [block] });
    expect(md).toBe('Run `npm install` first\n');
    expect(shape(blocksOf(md))).toEqual([
      {
        type: 'paragraph',
        runs: [{ text: 'Run ' }, { text: 'npm install', code: true }, { text: ' first' }],
      },
    ]);
  });

  it('keeps a footnote its own reference beside a run like it', () => {
    const md = articleToMarkdown({
      blocks: [{ id: 'p', type: 'paragraph', runs: [{ text: 'a' }, { text: '*', fn: 'n' }] }],
    });
    expect(md).toBe('a[^1]\n\n[^1]: n\n');
  });
});

// Work Tracker 1894: a mark is written once round every run it covers, so bold or italic holding inline code or a page
// link reads back as written, and no empty `****` is ever written.
describe('marks over several runs', () => {
  const runsOf = (markdown: string): ArticleRun[] => {
    const block = blocksOf(markdown)[0];
    return block && 'runs' in block ? block.runs : [];
  };
  const write = (runs: ArticleRun[]) =>
    articleToMarkdown({ blocks: [{ id: 'p', type: 'paragraph', runs }] });

  it('round-trips bold and italic round code, a page link and both, the Markdown unchanged', () => {
    for (const markdown of [
      '- **Worktree `node_modules`:** each worktree installs its own\n',
      '**Run `pnpm i` first**, then build\n',
      '*Run `pnpm i` first*, then build\n',
      '***Both `x` at once***\n',
      '**See `make ship`, then [the docs](https://x.dev)**\n',
      '*See [the docs](https://x.dev) and `make ship`*\n',
      '**bold *italic `code`* bold**\n',
      '~~gone `x`~~\n',
      '**`a*b`** and *`c**d`*\n',
    ]) {
      const read = articleFromMarkdown(markdown);
      expect('blocks' in read && articleToMarkdown({ blocks: read.blocks })).toBe(markdown);
    }
  });

  it('writes bold over code and a page link as one bold', () => {
    const md = write([
      { text: 'Worktree ', b: true },
      { text: 'node_modules', b: true, code: true },
      { text: ':', b: true },
      { text: ' see ' },
      { text: 'Setup', b: true, i: true, page: 'setup' } as ArticleRun,
    ]);
    expect(md).toBe('**Worktree `node_modules`:** see ***[[Setup]]***\n');
  });

  it('never writes an empty mark', () => {
    const md = write([
      { text: 'a', b: true },
      { text: '', b: true, i: true },
      { text: ' ', i: true },
      { text: ' ', s: true },
      { text: 'b' },
    ]);
    expect(md).toBe('**a**  b\n');
  });

  it('joins bold an earlier writer split round code: the page reads back whole', () => {
    const split = '- **Worktree** **`node_modules`****:** each worktree\n';
    const runs = runsOf(split);
    expect(runs).toEqual([
      { text: 'Worktree', b: true },
      { text: ' ' },
      { text: 'node_modules', b: true, code: true },
      { text: ':', b: true },
      { text: ' each worktree' },
    ]);
    expect(articleToMarkdown({ blocks: blocksOf(split) })).toBe(
      '- **Worktree `node_modules`:** each worktree\n',
    );
  });

  it('keeps a space between bold runs plain when anything else sits beside it', () => {
    expect(write([{ text: 'a', b: true }, { text: ' ' }, { text: 'b', i: true }])).toBe(
      '**a** *b*\n',
    );
    expect(
      write([
        { text: 'a', b: true },
        { text: ' ', s: true },
        { text: 'b', b: true },
      ]),
    ).toBe('**a** **b**\n');
  });

  // Every mix of bold, italic, strikethrough, code and links over a few runs reads back as written, and the Markdown it
  // writes reads back to write the same again. Only marks on white space may differ: a space's bold or a link's edge
  // outside it is not seen.
  it('reads back any mix of marks over a few runs', () => {
    let seed = 7;
    const rnd = (n: number) => {
      seed = (seed * 1_103_515_245 + 12_345) & 0x7fffffff;
      return seed % n;
    };
    const words = [
      '*',
      '_',
      '`',
      '[',
      ']',
      '\\',
      '~',
      '**',
      'a_b',
      '[[',
      'a',
      'bc',
      ' ',
      'x y',
      ':',
      '.',
      'w ',
    ];
    const seen = (runs: readonly ArticleRun[]) =>
      runs
        .flatMap((r) =>
          Array.from(r.text, (c) => {
            const shown = !!c.trim() || !!r.code;
            return `${c}${shown && r.b ? 'B' : ''}${shown && r.i ? 'I' : ''}${shown && r.s ? 'S' : ''}${r.code ? 'C' : ''}${shown ? (r.href ?? '') : ''}`;
          }),
        )
        .join('|');
    for (let t = 0; t < 3_000; t++) {
      const runs: ArticleRun[] = [];
      const n = 1 + rnd(5);
      for (let k = 0; k < n; k++) {
        const run: ArticleRun = { text: words[rnd(words.length)]! };
        if (rnd(2)) run.b = true;
        if (rnd(2)) run.i = true;
        if (rnd(5) === 0) run.s = true;
        if (rnd(5) === 0) {
          run.code = true;
          run.text = run.text.trim() || 'c';
        }
        if (rnd(6) === 0) run.href = rnd(2) ? 'https://x.dev' : 'https://y.dev';
        runs.push(run);
      }
      // A paragraph's edge spaces are its own matter (keepEdgeSpaces): words at both ends.
      runs[0]!.text = `S${runs[0]!.text}`;
      runs[n - 1]!.text += 'E';
      const want = normaliseRuns(runs);
      const md = write(want);
      const back = runsOf(md);
      expect(seen(back), md).toBe(seen(want));
      const again = write(back);
      expect(write(runsOf(again)), again).toBe(again);
    }
  });
});
