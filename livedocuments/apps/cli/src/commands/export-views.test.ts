// `export --all` (CLI29, E24) and a pull file read offline (CLI70), through the whole command: the suite every product
// CLI runs, over this CLI's formats and views.
import { describe, expect, it } from 'vitest';
import {
  articleFromMarkdown,
  pagesOf,
  withArticleFlow,
  withPageKindChosen,
  type Tab,
} from '@livedocuments/document';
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
  host: 'https://livedocuments.app',
  fields: { presentation: null },
  counted: { one: 'document', many: 'documents' },
  texts: [{ format: 'md', extension: 'md' }],
  drawn: 'SVG and Markdown',
  unknownFormat: 'gif',
  withoutAll: 'add --all',
  fileTabs: (flow: LooseTab) => [flow, { id: 'other-01', name: 'Other', elements: [] }],
  jsonView: ['layout', '--coarse'],
};

describeExportViews(facts);

const { host, cli } = exportViewsKit(facts);

describe('export --all of writing', () => {
  it('writes an article tab as its writing', async () => {
    const blank: Tab = { id: 'brief-0001', name: 'Brief', elements: [], templateChosen: true };
    const chosen = withPageKindChosen(blank, pagesOf(blank)[0]!.id, 'article', 'flow-a')!;
    const read = articleFromMarkdown('# Launch plan\n\nShip on **Friday**.');
    if (!('blocks' in read)) throw new Error('unread');
    const article = withArticleFlow(chosen, 'flow-a', { blocks: read.blocks });
    const { io } = await cli(
      ['export', '--all', '--to', 'out', '--format', 'md'],
      host({ 'dddd0004-doc': { name: 'Plans', tabs: [article] } }),
    );
    const md = io.fileMap.get('out/plans/brief.md')!.data;
    expect(md).toContain('# Launch plan');
    expect(md).toContain('Ship on **Friday**.');
  });
});
