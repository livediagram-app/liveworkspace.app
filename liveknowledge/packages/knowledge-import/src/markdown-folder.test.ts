import { describe, expect, it } from 'vitest';
import { archiveOf } from './__fixtures__/archive';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { frontMatterTitle, headingTitle } from './page-source';
import { planImport } from './plan';

const tree = (plan: Awaited<ReturnType<typeof planImport>>) =>
  plan.pages.map((page) => [page.key, page.title, page.parentKey]);

describe('Markdown Folder', () => {
  const handbook = () =>
    archiveOf({
      'docs/README.md': [
        '# Handbook',
        '',
        'Welcome. See [Setup](guides/setup.md), [[Deploy]] and [gone](missing.md).',
        '![Logo](img/logo.png) and again ![Logo](img/logo.png)',
      ].join('\n'),
      'docs/guides/setup.md': [
        '# Setup',
        '',
        'Back to [home](../README.md#top). [Spec](../files/spec.pdf) ![Shot](../img/missing.png)',
        '[ext](https://example.com) [js](javascript:alert(1)) [[Handbook|the start]] [[Nowhere]]',
        '![far](https://example.com/a.png) ![doc](../files/spec.pdf) [up](../../../etc/passwd)',
      ].join('\n'),
      'docs/guides/deploy.md': 'No heading here.',
      'docs/guides/advanced/tips.md': '# Tips',
      'docs/img/logo.png': 5,
      'docs/files/spec.pdf': 9,
      'docs/notes.txt': 'not a page',
    });

  it('takes a file beside a folder of its name as that folder’s page, as an export writes one', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({
        'deploys.md': '# Deploys\n\nSee [rollbacks](deploys/rollbacks.md).',
        'deploys/rollbacks.md': '# Rollbacks\n\nBack to [deploys](../deploys.md).',
        'deploys/rollbacks/Steps.md': '# Steps',
        'holidays.md': '# Holidays',
        // A folder with a page of its own keeps it: the file beside it is a page like any other.
        'guides.md': '# Guides (beside)',
        'guides/README.md': '# Guides',
        'guides/setup.md': '# Setup',
      }),
    );
    expect(tree(plan)).toEqual([
      ['p1', 'Deploys', null],
      ['p2', 'Rollbacks', 'p1'],
      ['p3', 'Steps', 'p2'],
      ['p4', 'Guides (beside)', null],
      ['p5', 'Guides', null],
      ['p6', 'Setup', 'p5'],
      ['p7', 'Holidays', null],
    ]);
    expect(plan.pages[0]!.links).toEqual([{ target: 'p2', text: 'rollbacks' }]);
    expect(plan.pages[1]!.links).toEqual([{ target: 'p1', text: 'deploys' }]);
  });

  it('takes a liveknowledge export’s front matter cover as the page’s cover picture, relative to its file', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({
        'a.md': '---\ntitle: "A"\ncover: "pictures/c.png"\n---\n\n# A\n\n![Shown](pictures/s.png)',
        'a/b.md': '---\ncover: "../pictures/c.png"\n---\n\n# B\n\n![Same](../pictures/c.png)',
        'c.md': '---\ncover: "pictures/gone.png"\n---\n\n# C',
        'd.md': '---\ncover: "https://x.test/c.png"\n---\n\n# D',
        'pictures/c.png': 4,
        'pictures/s.png': 4,
      }),
    );
    const [a, b, c, d] = plan.pages;
    expect(a!.pictures.map((p) => p.path)).toEqual(['pictures/s.png', 'pictures/c.png']);
    expect(a!.coverPicture).toBe(1);
    expect(a!.markdown).toBe('![Shown](knowledgebase-picture:0)');
    // One picture both shows in the writing and covers the page: read once.
    expect(b!.pictures.map((p) => p.path)).toEqual(['pictures/c.png']);
    expect(b!.coverPicture).toBe(0);
    expect(c!.coverPicture).toBeUndefined();
    expect(c!.warnings).toEqual([{ kind: 'missing-picture', detail: 'pictures/gone.png' }]);
    expect(d!).not.toHaveProperty('coverPicture');
    expect(plan.summary).toMatchObject({ pictures: 2, ignoredFiles: 0 });
  });

  it('keeps the front matter’s subtitle, and a title ending in a number sign', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({
        'a.md': '---\ntitle: "Using C #"\nsubtitle: "The basics"\n---\n\n# Using C \\#\n\nHi.',
        // An export from before the heading's `#` was escaped.
        'b.md': '---\ntitle: "Using F #"\n---\n\n# Using F #\n\nHi.',
        'c.md': '# Using G \\#\n\nHi.',
        'd.md': '# Closed #\n\nHi.',
      }),
    );
    expect(plan.pages.map((page) => [page.title, page.subtitle, page.markdown])).toEqual([
      ['Using C #', 'The basics', 'Hi.'],
      ['Using F #', undefined, 'Hi.'],
      ['Using G #', undefined, 'Hi.'],
      ['Closed', undefined, 'Hi.'],
    ]);
  });

  it('reads a front matter title unquoted only when its quotes close', () => {
    expect(frontMatterTitle(["title: 'open"])).toBe("'open");
    expect(frontMatterTitle(["title: '"])).toBe("'");
    expect(frontMatterTitle(['title: open"'])).toBe('open"');
    expect(frontMatterTitle(['owner: "Ana"'])).toBeNull();
  });

  it('keeps the writing between two dividers at the top of a page: only fields are front matter', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({
        'a.md': '# Guide\n\n---\n\nRead this first.\n\n---\n\nThen this.',
        'b.md': '---\nRead this first.\n\n---\n\nThen this.',
        'c.md': '---\r\n# a note\r\ntitle: Fields\r\ntags:\r\n  - ops\r\n---\r\nBody.',
        'd.md': '---\n\ntitle: a gap\n\n---',
      }),
    );
    expect(plan.pages.map((p) => [p.title, p.markdown])).toEqual([
      ['Guide', '***\n\nRead this first.\n\n---\n\nThen this.'],
      ['b', '***\nRead this first.\n\n---\n\nThen this.'],
      ['Fields', 'Body.'],
      ['d', '***\n\ntitle: a gap\n\n---'],
    ]);
  });

  it('names a page by its heading’s words, its marks and address gone and its picture kept in the writing', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({
        'a.md': '# **Alpha** `useThing` for snake_case_names\n\nSee [[Beta]].',
        'b.md': '# [Beta](https://example.com) ![Build](logo.png)\n\nHi.',
        'c.md': '# ![Gamma](logo.png)\n\nHi.',
        'd.md': '# ![](logo.png)\n\n# Delta\n\nHi.',
        'logo.png': 4,
      }),
    );
    expect(plan.pages.map((p) => [p.title, p.markdown])).toEqual([
      ['Alpha useThing for snake_case_names', 'See [Beta](knowledgebase-page:p2).'],
      ['Beta', '![Build](knowledgebase-picture:0)\n\nHi.'],
      ['Gamma', '![Gamma](knowledgebase-picture:0)\n\nHi.'],
      ['Delta', '# ![](knowledgebase-picture:0)\n\n# Delta\n\nHi.'],
    ]);
  });

  it('reads a wiki link’s bar written escaped, as a table’s cell needs it', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({
        'a.md': '# A\n\n| Page |\n| --- |\n| [[Setup\\|how to start]] |',
        'setup.md': '# Setup\n\nHi.',
      }),
    );
    expect(plan.pages[0]!.markdown).toContain('| [how to start](knowledgebase-page:p2) |');
  });

  it('keeps a title’s own closing # and drops only a spaced closing run (CommonMark)', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({
        'a.md': '# Using C#\n\nBody.',
        'b.md': '# F# and C# ##\n\nBody.',
        'c.md': '# Plain #\n\nBody.',
      }),
    );
    expect(plan.pages.map((p) => [p.title, p.markdown])).toEqual([
      ['Using C#', 'Body.'],
      ['F# and C#', 'Body.'],
      ['Plain', 'Body.'],
    ]);
  });

  it('reads a heading line in one pass, however long its runs of spaces', () => {
    expect(headingTitle('# #')).toBe('');
    expect(headingTitle('#Title')).toBeNull();
    expect(headingTitle('#\tTabbed  ##  ')).toBe('Tabbed');
    const spaces = `# a${' '.repeat(20_000)}b`;
    const hashes = `# a${' #'.repeat(10_000)}b`;
    // The pattern it replaces took 13 s over 4,000 spaces.
    const spent = cpuMsOf(() => {
      expect(headingTitle(spaces)).toBe(spaces.slice(2));
      expect(headingTitle(hashes)).toBe(hashes.slice(2));
    });
    expect(spent).toBeLessThan(cpuBudgetMs(50));
  });

  it('takes a page’s title from its front matter when it has no heading, and drops the front matter', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({
        'a.md': '---\ntitle: "Deploys: \\"how\\""\nowner: "Ana"\n---\n\nWe deploy.',
        'b.md': "---\ntitle: 'It''s here'\n---\nBody.",
        'c.md': '---\ntitle: Plain words\n---\n# Heading wins',
        'd.md': '---\ntitle: ""\n---\nNo title.',
        'e.md': '---\ntitle: "broken\\"\n---\n',
      }),
    );
    expect(plan.pages.map((p) => [p.title, p.markdown])).toEqual([
      ['Deploys: "how"', 'We deploy.'],
      ["It's here", 'Body.'],
      ['Heading wins', ''],
      ['d', 'No title.'],
      ['broken\\', ''],
    ]);
  });

  it('makes the tree from the folders: the zipped folder’s README is the top page, listed first', async () => {
    const plan = await planImport('markdown-folder', handbook());
    expect(tree(plan)).toEqual([
      ['p1', 'Handbook', null],
      ['p2', 'guides', null],
      ['p3', 'advanced', 'p2'],
      ['p4', 'Tips', 'p3'],
      ['p5', 'deploy', 'p2'],
      ['p6', 'Setup', 'p2'],
    ]);
    expect(plan.summary).toEqual({
      source: 'markdown-folder',
      pages: 6,
      pictures: 1,
      attachments: 1,
      skipped: [],
      ignoredFiles: 1,
      blocked: null,
    });
  });

  it('turns relative links and [[Title]] into page links, and leaves the rest as links', async () => {
    const plan = await planImport('markdown-folder', handbook());
    const [home, , , , , setup] = plan.pages;
    expect(home!.markdown).toBe(
      [
        'Welcome. See [Setup](knowledgebase-page:p6), [Deploy](knowledgebase-page:p5) and [gone](missing.md).',
        '![Logo](knowledgebase-picture:0) and again ![Logo](knowledgebase-picture:0)',
      ].join('\n'),
    );
    expect(home!.links).toEqual([
      { target: 'p6', text: 'Setup' },
      { target: 'p5', text: 'Deploy' },
    ]);
    expect(setup!.markdown).toBe(
      [
        'Back to [home](knowledgebase-page:p1). Spec Shot',
        '[ext](https://example.com) js [the start](knowledgebase-page:p1) [[Nowhere]]',
        '[far](https://example.com/a.png) doc [up](../../../etc/passwd)',
        '',
        '**Attachments**',
        '',
        '- spec.pdf',
      ].join('\n'),
    );
    expect(setup!.attachments).toEqual(['spec.pdf']);
    expect(setup!.warnings).toEqual([
      { kind: 'missing-picture', detail: '../img/missing.png' },
      { kind: 'unsafe-link', detail: 'js' },
    ]);
  });

  it('reads a picture that is a link as the picture and its link, and one on the web as a link', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({
        'a.md': [
          '[![Build](https://img.example.com/x.svg)](https://ci.example.com)',
          '[![Shot](p.png)](b.md) [![](p.png)](https://example.com)',
          '[![Shot](p.png)](p.png) [![Gone](gone.png)](https://example.com)',
          '![](https://example.com/a.png)',
          '[![](https://img.example.com/)](https://example.com)',
        ].join('\n'),
        'b.md': '# B',
        'p.png': 4,
      }),
    );
    expect(plan.pages[0]!.markdown).toBe(
      [
        '[Build](https://ci.example.com)',
        '[![Shot](knowledgebase-picture:0)](knowledgebase-page:p2) [![p](knowledgebase-picture:0)](https://example.com)',
        '![Shot](knowledgebase-picture:0) [Gone](https://example.com)',
        '[https://example.com/a.png](https://example.com/a.png)',
        '[https://img.example.com/](https://example.com)',
      ].join('\n'),
    );
  });

  it('collects pictures without reading them, until the plan’s reader asks', async () => {
    const archive = handbook();
    const plan = await planImport('markdown-folder', archive);
    expect(archive.reads.filter((path) => !path.endsWith('.md'))).toEqual([]);
    const [logo] = plan.pages[0]!.pictures;
    expect(logo).toMatchObject({ path: 'docs/img/logo.png', alt: 'Logo', size: 5 });
    expect((await logo!.read()).byteLength).toBe(5);
    expect(archive.reads.at(-1)).toBe('docs/img/logo.png');
  });

  it('drops folders that only wrap the archive, and reads index.md, front matter and a late heading', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({
        'vault/a.md': 'Alpha',
        'vault/sub/index.md': 'The folder page',
        'vault/sub/b.markdown': '---\ntitle: ignored\n---\nIntro line\r\n\r\n# Late Title ##\nBody',
        'vault/sub/c.md': '```\n# not a title\n```\n\n# Real Title\n\nText',
      }),
    );
    expect(tree(plan)).toEqual([
      ['p1', 'a', null],
      ['p2', 'sub', null],
      ['p3', 'Late Title', 'p2'],
      ['p4', 'Real Title', 'p2'],
    ]);
    expect(plan.pages[2]!.markdown).toBe('Intro line\n\n# Late Title ##\nBody');
    expect(plan.pages[3]!.markdown).toBe('```\n# not a title\n```\n\n# Real Title\n\nText');
  });

  // knowledgebase-import.md "The top folder's own page": a folder that is picked (its files at the root) and a zip
  // of that folder (its files under the folder's name) are the same knowledgebase. They read differently before:
  // the zip's README became the parent of every other page, and took the folder's name.
  describe('the same folder, picked and zipped', () => {
    const files: Record<string, string> = {
      'README.md': 'No heading: the top page keeps its file’s name.',
      'alpha.md': '# Alpha\n\nSee [the start](README.md) and [Deep](one/two/deep.md).',
      'guides/README.md': '# Guides',
      'guides/setup.md': '# Setup\n\nBack to [the start](../README.md).',
      'one/two/deep.md': '# Deep',
      'zeta.md': '# Zeta',
    };
    const under = (folder: string) =>
      Object.fromEntries(Object.entries(files).map(([path, text]) => [`${folder}${path}`, text]));
    // The tree by titles, so the two can be compared whatever their paths.
    const shape = (plan: Awaited<ReturnType<typeof planImport>>) => {
      const titles = new Map(plan.pages.map((page) => [page.key, page.title]));
      return plan.pages.map((page) => [
        page.title,
        page.parentKey ? titles.get(page.parentKey) : null,
      ]);
    };

    it.each([
      ['a zip of the folder', 'handbook/'],
      ['a zip that wraps the folder twice', 'export/handbook/'],
    ])('reads %s as it reads the folder picked', async (_name, folder) => {
      const picked = await planImport('markdown-folder', archiveOf(files));
      const zipped = await planImport('markdown-folder', archiveOf(under(folder)));
      expect(shape(picked)).toEqual([
        ['README', null],
        ['Alpha', null],
        ['Guides', null],
        ['Setup', 'Guides'],
        ['one', null],
        ['two', 'one'],
        ['Deep', 'two'],
        ['Zeta', null],
      ]);
      expect(shape(zipped)).toEqual(shape(picked));
      expect(zipped.summary.pages).toBe(picked.summary.pages);
    });

    it('still keeps a README below the top as its folder’s page, the parent of what is in it', async () => {
      const plan = await planImport('markdown-folder', archiveOf(under('handbook/')));
      expect(shape(plan)).toContainEqual(['Setup', 'Guides']);
    });

    it('keeps a lone README beside nothing as the one page', async () => {
      const plan = await planImport('markdown-folder', archiveOf({ 'handbook/README.md': '# Hi' }));
      expect(shape(plan)).toEqual([['Hi', null]]);
    });
  });

  it('lists the top folder’s own page first, beside its siblings', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({ 'alpha.md': '# Alpha', 'README.md': 'Start', 'one/two/deep.md': '# Deep' }),
    );
    expect(tree(plan)).toEqual([
      ['p1', 'README', null],
      ['p2', 'Alpha', null],
      ['p3', 'one', null],
      ['p4', 'two', 'p3'],
      ['p5', 'Deep', 'p4'],
    ]);
  });

  it('answers an empty plan for an archive with no pages', async () => {
    const plan = await planImport('markdown-folder', archiveOf({ 'a.png': 1 }));
    expect(plan.pages).toEqual([]);
    expect(plan.summary).toMatchObject({ pages: 0, ignoredFiles: 1, blocked: null });
  });

  it('keeps both pages of one title, and [[Title]] finds the first in tree order', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({
        'a/notes.md': '# Notes\n\nFirst.',
        'b/notes.md': '# Notes\n\nSecond, see [[notes]] and [[Notes#part]].',
      }),
    );
    expect(tree(plan)).toEqual([
      ['p1', 'a', null],
      ['p2', 'Notes', 'p1'],
      ['p3', 'b', null],
      ['p4', 'Notes', 'p3'],
    ]);
    expect(plan.pages[3]!.markdown).toBe(
      'Second, see [notes](knowledgebase-page:p2) and [Notes](knowledgebase-page:p2).',
    );
    expect(plan.pages[1]!.warnings).toEqual([]);
    expect(plan.pages[3]!.warnings).toEqual([
      { kind: 'duplicate-title', detail: 'Another page has this title.' },
    ]);
  });

  it('finds a page by its file name when no title matches', async () => {
    const plan = await planImport(
      'markdown-folder',
      archiveOf({ 'release-notes.md': '# What Changed', 'b.md': 'See [[release-notes]].' }),
    );
    expect(plan.pages[0]!.markdown).toBe('See [release-notes](knowledgebase-page:p2).');
  });
});
