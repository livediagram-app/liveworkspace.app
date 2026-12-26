import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { describe, expect, it } from 'vitest';
import {
  looksLikeMarkdown,
  parseInline,
  parseMarkdownBlocks,
  plainTextBlocks,
} from './article-markdown';

// livedocuments/docs/specs/007-editor/article-pages.md "Writing": a paste of Markdown becomes the blocks it means.
const shape = (text: string) =>
  parseMarkdownBlocks(text).map(({ id: _id, ...b }) => {
    void _id;
    return b;
  });

describe('Markdown pasted into an article', () => {
  it('reads headings, lists by indent, to-dos, quotes, code and dividers', () => {
    expect(
      shape(
        [
          '# Plan',
          'First line',
          'joins the second.',
          '',
          '- one',
          '  - nested',
          '1. step',
          '- [x] done',
          '- [ ] open',
          '> said',
          '```',
          'a = 1',
          '```',
          '---',
        ].join('\n'),
      ),
    ).toEqual([
      { type: 'paragraph', style: 'h1', runs: [{ text: 'Plan' }] },
      { type: 'paragraph', runs: [{ text: 'First line joins the second.' }] },
      { type: 'list', list: 'bullet', runs: [{ text: 'one' }] },
      { type: 'list', list: 'bullet', level: 1, runs: [{ text: 'nested' }] },
      { type: 'list', list: 'numbered', runs: [{ text: 'step' }] },
      { type: 'list', list: 'todo', checked: true, runs: [{ text: 'done' }] },
      { type: 'list', list: 'todo', runs: [{ text: 'open' }] },
      { type: 'paragraph', style: 'quote', runs: [{ text: 'said' }] },
      { type: 'code', text: 'a = 1' },
      { type: 'divider' },
    ]);
  });

  it('reads inline formats and safe links only', () => {
    expect(parseInline('a **b** *c* ~~d~~ `e` [f](https://x.dev) [g](javascript:x)')).toEqual([
      { text: 'a ' },
      { text: 'b', b: true },
      { text: ' ' },
      { text: 'c', i: true },
      { text: ' ' },
      { text: 'd', s: true },
      { text: ' ' },
      { text: 'e', code: true },
      { text: ' ' },
      { text: 'f', href: 'https://x.dev' },
      { text: ' g' },
    ]);
  });

  // `***x***` is bold and italic at once, as every Markdown writes it (this file's own writer too): it read as a
  // literal `*`, bold text and another `*`, so the italic was lost and two stars were left in the words.
  it('reads triple stars and underscores as bold and italic at once', () => {
    expect(parseInline('a ***b*** c')).toEqual([
      { text: 'a ' },
      { text: 'b', b: true, i: true },
      { text: ' c' },
    ]);
    expect(parseInline('___b___')).toEqual([{ text: 'b', b: true, i: true }]);
    expect(parseInline('*x****y***')).toEqual([
      { text: 'x', i: true },
      { text: 'y', b: true, i: true },
    ]);
  });

  // Emphasis nests as CommonMark has it: bold holding an italic of the same character read as a literal `*`, an italic
  // and leftover stars, so an agent's `**Note: *this* matters**` lost its bold.
  it('reads emphasis nested in emphasis of the same character', () => {
    const bold = (text: string) => ({ text, b: true as const });
    const ital = (text: string) => ({ text, i: true as const });
    const both = (text: string) => ({ text, b: true as const, i: true as const });
    expect(parseInline('**bold *italic* bold**')).toEqual([
      bold('bold '),
      both('italic'),
      bold(' bold'),
    ]);
    expect(parseInline('__bold _italic_ bold__')).toEqual([
      bold('bold '),
      both('italic'),
      bold(' bold'),
    ]);
    expect(parseInline('*it **bold** it*')).toEqual([ital('it '), both('bold'), ital(' it')]);
    expect(parseInline('_it __bold__ it_')).toEqual([ital('it '), both('bold'), ital(' it')]);
    expect(parseInline('**bold *italic***')).toEqual([bold('bold '), both('italic')]);
    expect(parseInline('***italic* bold**')).toEqual([both('italic'), bold(' bold')]);
    expect(parseInline('__my_var_name__')).toEqual([bold('my_var_name')]);
    // Side by side, as the writer puts runs, they stay apart.
    expect(parseInline('**a** *b* **c**')).toEqual([
      bold('a'),
      { text: ' ' },
      ital('b'),
      { text: ' ' },
      bold('c'),
    ]);
    expect(looksLikeMarkdown('**bold *italic* bold**')).toBe(true);
  });

  it('reads unclosed nested emphasis in linear time', () => {
    const n = 20_000;
    let took = 0;
    for (const text of [
      '**' + 'a *b* '.repeat(n),
      '*a' + ' **b**'.repeat(n),
      '__' + 'a _b_ '.repeat(n),
    ])
      took += cpuMsOf(() => parseInline(text));
    // Measured about 50 ms for the three: each group stops at a `**`, so no marker is tried twice.
    expect(took).toBeLessThan(cpuBudgetMs(500));
  });

  it('reads no emphasis from an underscore inside a word, as CommonMark', () => {
    expect(parseInline('snake_case_name and my__private__helper or a___b___c')).toEqual([
      { text: 'snake_case_name and my__private__helper or a___b___c' },
    ]);
    expect(parseInline('a_b _c_ (__d__) é_x_')).toEqual([
      { text: 'a_b ' },
      { text: 'c', i: true },
      { text: ' (' },
      { text: 'd', b: true },
      { text: ') é_x_' },
    ]);
  });

  it('tells Markdown from plain text, which pastes a paragraph a line', () => {
    expect(looksLikeMarkdown('## Heading')).toBe(true);
    expect(looksLikeMarkdown('Dear team,\nthanks for today.')).toBe(false);
    expect(plainTextBlocks('a\n\nb').map((b) => b.type === 'paragraph' && b.runs[0]!.text)).toEqual(
      ['a', 'b'],
    );
  });
});

describe('hard line breaks', () => {
  it('breaks a paragraph line ending in two or more spaces or a backslash', () => {
    expect(shape('Jordan Blake  \nHarbour Coffee\\\nBristol   \nBS8 1AA')).toEqual([
      { type: 'paragraph', runs: [{ text: 'Jordan Blake\nHarbour Coffee\nBristol\nBS8 1AA' }] },
    ]);
  });

  it('joins a line with one trailing space, an escaped backslash or a backslash then a space', () => {
    expect(shape('one \ntwo\\\\\nthree\\ \nfour')).toEqual([
      { type: 'paragraph', runs: [{ text: 'one two\\ three\\ four' }] },
    ]);
  });

  it('keeps the last line literal: its spaces go, its backslash stays', () => {
    expect(shape('a  \n\nb\\')).toEqual([
      { type: 'paragraph', runs: [{ text: 'a' }] },
      { type: 'paragraph', runs: [{ text: 'b\\' }] },
    ]);
  });

  it('keeps inline marks across a break', () => {
    expect(shape('**bold\\\nstill bold** plain')).toEqual([
      {
        type: 'paragraph',
        runs: [{ text: 'bold\nstill bold', b: true }, { text: ' plain' }],
      },
    ]);
  });

  it('reads a line of 50,000 spaces, and lines ending in them, in linear time', () => {
    const spaces = ' '.repeat(50_000);
    const ms = cpuMsOf(() => {
      expect(shape(`a\n${spaces}\nb`)).toHaveLength(2);
      expect(shape(`a${spaces}\nb${spaces}x\nc\\${spaces}`)).toHaveLength(1);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(50));
  });

  it('reads a link whose address holds balanced parentheses whole, as CommonMark does', () => {
    const href = 'https://en.wikipedia.org/wiki/Mercury_(planet)';
    expect(parseInline(`See [Mercury](${href}).`)).toEqual([
      { text: 'See ' },
      { text: 'Mercury', href },
      { text: '.' },
    ]);
    expect(shape(`- [Mercury](${href})\n\n| a |\n|---|\n| [M](${href}) |`)).toMatchObject([
      { type: 'list', runs: [{ text: 'Mercury', href }] },
      { type: 'table', rows: [{}, { cells: [[{ text: 'M', href }]] }] },
    ]);
    expect(looksLikeMarkdown(`Read [Mercury](${href}) first`)).toBe(true);
    // An unbalanced one still ends at its first `)`.
    expect(parseInline('[a](https://x.dev/a)b)')).toEqual([
      { text: 'a', href: 'https://x.dev/a' },
      { text: 'b)' },
    ]);
  });

  it('reads runs of open parentheses in link addresses in linear time', () => {
    const opens = `[a](${'(b'.repeat(25_000)}`;
    const pairs = `[a](${'b(c)'.repeat(12_000)}`;
    const ms = cpuMsOf(() => {
      expect(parseInline(opens)).toHaveLength(1);
      expect(parseInline(pairs)).toHaveLength(1);
      expect(looksLikeMarkdown(`x${opens}`)).toBe(false);
      expect(looksLikeMarkdown(`x${'[a]((b'.repeat(10_000)}`)).toBe(false);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(50));
  });
});

describe('pasted tables and contents', () => {
  it('recognises a pipe table or a [TOC] line as Markdown, and plain bars as not', () => {
    expect(looksLikeMarkdown('| a | b |\n|---|---|\n| 1 | 2 |')).toBe(true);
    expect(looksLikeMarkdown('[TOC]')).toBe(true);
    expect(looksLikeMarkdown('| a | b |\n| 1 | 2 |')).toBe(false);
  });

  it('tells Markdown in linear time on runs of brackets', () => {
    const brackets = `x${'['.repeat(50_000)}`;
    const links = `x${'[a]('.repeat(20_000)}`;
    const ms = cpuMsOf(() => {
      expect(looksLikeMarkdown(brackets)).toBe(false);
      expect(looksLikeMarkdown(links)).toBe(false);
    });
    expect(ms).toBeLessThan(cpuBudgetMs(50));
  });

  it('reads a pipe table as a table block', () => {
    const [table] = parseMarkdownBlocks('| a | b |\n:---: | ---\n| 1 | 2 |');
    if (table?.type !== 'table') throw new Error('no table');
    expect(table.header).toBe(true);
    expect(table.cols).toHaveLength(2);
    expect(table.rows.map((r) => r.cells.map((c) => c[0]?.text ?? ''))).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('keeps an all-empty header table with no body as one empty row', () => {
    const [table] = parseMarkdownBlocks('|  |  |\n|---|---|');
    expect(table?.type === 'table' && table.rows).toHaveLength(1);
  });

  it('reads [TOC] lines as contents blocks', () => {
    expect(shape('# A\n\n[TOC 2]')).toEqual([
      { type: 'paragraph', style: 'h1', runs: [{ text: 'A' }] },
      { type: 'toc', depth: 2 },
    ]);
  });
});

describe('escapes and code spans', () => {
  it('reads a backslash in code as a backslash, and no escape inside code', () => {
    expect(parseInline('Type `\\` to escape')).toEqual([
      { text: 'Type ' },
      { text: '\\', code: true },
      { text: ' to escape' },
    ]);
    expect(parseInline('Path `C:\\Users\\` here and `x`')).toEqual([
      { text: 'Path ' },
      { text: 'C:\\Users\\', code: true },
      { text: ' here and ' },
      { text: 'x', code: true },
    ]);
    // Outside code an escaped backtick is a backtick, and opens no span.
    expect(parseInline('\\`not code` and \\*star\\*')).toEqual([{ text: '`not code` and *star*' }]);
  });

  it('holds escapes in linear time round many unclosed backtick runs', () => {
    const text = Array.from({ length: 3_000 }, (_, i) => '`'.repeat((i % 50) + 1) + ' \\*').join(
      ' ',
    );
    expect(cpuMsOf(() => parseInline(text))).toBeLessThan(cpuBudgetMs(200));
  });
});

describe('list levels', () => {
  const levels = (text: string) =>
    parseMarkdownBlocks(text).map((b) => (b.type === 'list' ? (b.level ?? 0) : null));
  it('nests a list indented 4 a level, or 3 under a number, one level a step', () => {
    // Read at 2 spaces a level, Notion's and Confluence's 4-space lists skipped levels: 0, 2, 4.
    expect(levels('- a\n    - b\n        - c\n    - d\n- e')).toEqual([0, 1, 2, 1, 0]);
    expect(levels('1. a\n   1. b\n      1. c')).toEqual([0, 1, 2]);
    expect(levels('- a\n\n    - b\n\n- c')).toEqual([0, 1, 0]);
  });
  it('nests an item one level under the item holding it, however far in it is written', () => {
    expect(levels('- a\n  - b\n      - c\n  - d')).toEqual([0, 1, 2, 1]);
    expect(levels('1. a\n   - b\n     - c')).toEqual([0, 1, 2]);
    expect(levels('- a\n    - b\n  - c')).toEqual([0, 1, 1]);
    expect(levels('- a\n - b')).toEqual([0, 0]);
  });
  it('reads the writer’s 2 spaces a level as before, each list on its own', () => {
    expect(levels('- a\n  - b\n    - c')).toEqual([0, 1, 2]);
    expect(levels('  - lone')).toEqual([1]);
    expect(levels('- a\n    - b\n\nText\n\n- c\n  - d')).toEqual([0, 1, null, 0, 1]);
  });
});

describe('backslash escapes', () => {
  it('takes any escaped ASCII punctuation as the character, as Pandoc and Google Docs write it', () => {
    // `\$5` and `\|` kept their backslashes.
    expect(parseInline('It costs \\$5 \\| pipe \\< \\= \\{x\\} \\"q\\" 50\\% a\\@b')).toEqual([
      { text: 'It costs $5 | pipe < = {x} "q" 50% a@b' },
    ]);
    // A backslash before anything else stays.
    expect(parseInline('C:\\Users\\docs')).toEqual([{ text: 'C:\\Users\\docs' }]);
  });
});

describe('links with a title', () => {
  it('reads a link whose address carries a title, the title dropped', () => {
    expect(
      parseInline('See [docs](https://x.com/a "The Docs") and [b](https://y.com \'t\').'),
    ).toEqual([
      { text: 'See ' },
      { text: 'docs', href: 'https://x.com/a' },
      { text: ' and ' },
      { text: 'b', href: 'https://y.com' },
      { text: '.' },
    ]);
  });

  it('stays linear on links left open after a run of spaces', () => {
    const text = `[a](b${' '.repeat(20_000)}x `.repeat(20);
    expect(cpuMsOf(() => parseInline(text))).toBeLessThan(cpuBudgetMs(200));
  });
});

describe('setext headings', () => {
  it('reads a paragraph underlined with = or - as a heading', () => {
    expect(shape('Title\n=====\n\nSub\n---\nBody\n\n---\n\nAfter')).toEqual([
      { type: 'paragraph', style: 'h1', runs: [{ text: 'Title' }] },
      { type: 'paragraph', style: 'h2', runs: [{ text: 'Sub' }] },
      { type: 'paragraph', runs: [{ text: 'Body' }] },
      { type: 'divider' },
      { type: 'paragraph', runs: [{ text: 'After' }] },
    ]);
  });
});

describe('list items over several lines', () => {
  it('carries an item on over a wrapped, indented line', () => {
    // The wrapped line read as a paragraph of its own, between two lists.
    expect(
      shape('- item one\n  continues here\n- item two\n    - nested\n      wraps too\nAfter'),
    ).toEqual([
      { type: 'list', list: 'bullet', runs: [{ text: 'item one continues here' }] },
      { type: 'list', list: 'bullet', runs: [{ text: 'item two' }] },
      { type: 'list', list: 'bullet', level: 1, runs: [{ text: 'nested wraps too' }] },
      { type: 'paragraph', runs: [{ text: 'After' }] },
    ]);
  });
});

// Work Tracker 1894: marks read left to right round inline code, links and page links (article-inline-reader).
describe('marks round code and links', () => {
  it('reads bold and italic holding inline code, even code holding the mark', () => {
    expect(parseInline('**Worktree `node_modules`:**')).toEqual([
      { text: 'Worktree ', b: true },
      { text: 'node_modules', b: true, code: true },
      { text: ':', b: true },
    ]);
    expect(parseInline('*see `a*b` here*')).toEqual([
      { text: 'see ', i: true },
      { text: 'a*b', i: true, code: true },
      { text: ' here', i: true },
    ]);
    expect(parseInline('**a `**` b**')).toEqual([
      { text: 'a ', b: true },
      { text: '**', b: true, code: true },
      { text: ' b', b: true },
    ]);
  });

  it('reads bold round a page link as one bold, never reading marks inside its title', () => {
    expect(parseInline('**see [[Setup *Guide*]] now**')).toEqual([
      { text: 'see [[Setup *Guide*]] now', b: true },
    ]);
  });

  it('gives a link precedence over a mark that would cross it', () => {
    expect(parseInline('*a [b* c](https://x.dev)')).toEqual([
      { text: '*a ' },
      { text: 'b* c', href: 'https://x.dev' },
    ]);
  });

  it('joins runs split by an earlier writer, never reading empty marks', () => {
    expect(parseInline('**Worktree** **`node_modules`****:**')).toEqual([
      { text: 'Worktree', b: true },
      { text: ' ' },
      { text: 'node_modules', b: true, code: true },
      { text: ':', b: true },
    ]);
    expect(parseInline('**a****b**')).toEqual([{ text: 'ab', b: true }]);
    expect(parseInline('a **** b')).toEqual([{ text: 'a **** b' }]);
  });

  it('reads which of bold and italic is outer from the first to close', () => {
    expect(parseInline('***a*b**')).toEqual([
      { text: 'a', b: true, i: true },
      { text: 'b', b: true },
    ]);
    expect(parseInline('***a**b*')).toEqual([
      { text: 'a', b: true, i: true },
      { text: 'b', i: true },
    ]);
    expect(parseInline('**x*y****z*')).toEqual([
      { text: 'x', b: true },
      { text: 'y', b: true, i: true },
      { text: 'z', i: true },
    ]);
  });

  it('opens no mark before a space and closes none after one', () => {
    expect(parseInline('5 * 3 * 2 and ** a **')).toEqual([{ text: '5 * 3 * 2 and ** a **' }]);
    expect(parseInline('**5 * 3**')).toEqual([{ text: '5 * 3', b: true }]);
  });

  // Each shape is built to make a search for a closer fail and the next one search again: one remembers where it
  // found nothing, so the reading stays linear: doubling the lines doubles the time (measured 5,000 to 40,000 repeats,
  // 3 to 107 ms a shape). At 5,000 repeats all fifteen take about 130 ms here; the timeout is past the CI budget.
  it('reads long worst-case lines in linear time', { timeout: 60_000 }, () => {
    const n = 5_000;
    let took = 0;
    for (const text of [
      '**a '.repeat(n),
      '_a '.repeat(n),
      '**a ***b '.repeat(n),
      '***a **b '.repeat(n),
      '*a **b ***c '.repeat(n),
      '__a __b '.repeat(n),
      '**a *'.repeat(n / 2) + 'x' + '* a**'.repeat(n / 2),
      '*a **'.repeat(n / 2) + 'x' + '** a*'.repeat(n / 2),
      '**`a` '.repeat(n),
      '**[[a]] '.repeat(n),
      '[a](b "'.repeat(n),
      '[a `](x)` '.repeat(n),
      '`a ``b '.repeat(n),
      '~~a ~b '.repeat(n),
      '*_'.repeat(3 * n),
    ])
      took += cpuMsOf(() => parseInline(text));
    expect(took).toBeLessThan(cpuBudgetMs(1_500));
  });

  // Paste detection read bold with a regex of nested repeats; it now asks the reader.
  it(
    'tells pasted bold from plain text, in linear time on a long unclosed run',
    { timeout: 60_000 },
    () => {
      expect(looksLikeMarkdown('Some **bold** words')).toBe(true);
      expect(looksLikeMarkdown('**Worktree `node_modules`:** each')).toBe(true);
      expect(looksLikeMarkdown('2 ** 3 and a ** b')).toBe(false);
      let took = 0;
      for (const text of [
        '**a *b '.repeat(10_000),
        '**' + 'a*'.repeat(25_000),
        '**'.repeat(25_000),
      ])
        took += cpuMsOf(() => looksLikeMarkdown(text));
      expect(took).toBeLessThan(cpuBudgetMs(1_000));
    },
  );
});

describe('a code fence stepped in under a list item', () => {
  it('reads its code without the step', () => {
    const blocks = parseMarkdownBlocks(
      ['1. Run it:', '', '   ```sh', '   if ok; then', '     go', ' fi', '   ```'].join('\n'),
    );
    expect(blocks[1]).toMatchObject({ type: 'code', lang: 'sh', text: 'if ok; then\n  go\nfi' });
  });
});
