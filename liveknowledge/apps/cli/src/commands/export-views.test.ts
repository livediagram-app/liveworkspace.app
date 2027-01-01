// `export --all` (CLI29, E24) and a pull file read offline (CLI70), through the whole command: the suite every product
// CLI runs, over this CLI's formats and views.
import { describe, expect, it } from 'vitest';
import {
  articleFromMarkdown,
  pagesOf,
  withArticleFlow,
  withPageKindChosen,
  type Tab,
} from '@liveknowledge/document';
import {
  describeExportViews,
  exportViewsKit,
  type LooseTab,
} from '@liveworkspace/cli-kit/testing/suites/export-views';
import { ITEM } from '../item';
import { run } from '../main';
import { PULL_FILES } from '../sync/pull-file';
import { fakeIo } from '../testing/fake-io';

const facts = {
  item: ITEM,
  files: PULL_FILES,
  fakeIo,
  run,
  host: 'https://liveknowledge.app',
  fields: { presentation: null },
  counted: { one: 'knowledgebase', many: 'knowledgebases' },
  texts: [{ format: 'md', extension: 'md' }],
  drawn: 'SVG and Markdown',
  unknownFormat: 'gif',
  withoutAll: 'export needs a knowledgebase and a folder, or --all --to <dir>',
  fileTabs: (flow: LooseTab) => [flow, { id: 'other-01', name: 'Other', elements: [] }],
  jsonView: ['layout', '--coarse'],
};

describeExportViews(facts);

const { host, cli } = exportViewsKit(facts);

describe('export --all of writing', () => {
  it('writes a page as its writing, its links by the titles their pages have now', async () => {
    const blank: Tab = { id: 'brief-0001', name: 'Brief', elements: [], templateChosen: true };
    const chosen = withPageKindChosen(blank, pagesOf(blank)[0]!.id, 'article', 'flow-a')!;
    const read = articleFromMarkdown('# Launch plan\n\nShip on **Friday**.');
    if (!('blocks' in read)) throw new Error('unread');
    const link = {
      id: 'l',
      type: 'paragraph' as const,
      runs: [{ text: 'Old Name', page: 'other-0002' }],
    };
    const page = withArticleFlow(chosen, 'flow-a', { blocks: [...read.blocks, link] });
    const other: Tab = { id: 'other-0002', name: 'Rollbacks', elements: [] };
    const { io } = await cli(
      ['export', '--all', '--to', 'out', '--format', 'md'],
      host({ 'dddd0004-doc': { name: 'Plans', tabs: [page, other] } }),
    );
    const md = io.fileMap.get('out/plans/brief.md')!.data;
    expect(md).toContain('# Launch plan');
    expect(md).toContain('Ship on **Friday**.');
    expect(md).toContain('[[Rollbacks]]');
  });
});
