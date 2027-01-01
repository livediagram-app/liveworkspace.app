// `export --all` (CLI29, E24) and a pull file read offline (CLI70), through the whole command: the suite every product
// CLI runs, over this CLI's formats and views.
import { describe, expect, it } from 'vitest';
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
  host: 'https://www.livediagram.app',
  fields: { presentation: null },
  counted: { one: 'document', many: 'documents' },
  texts: [
    { format: 'mermaid', extension: 'mmd' },
    { format: 'md', extension: 'md' },
  ],
  drawn: 'SVG, Mermaid and Markdown',
  unknownFormat: 'gif',
  withoutAll: 'add --all',
  fileTabs: (flow: LooseTab) => [flow, { id: 'other-01', name: 'Other', elements: [] }],
  jsonView: ['layout', '--coarse'],
};

describeExportViews(facts);

const { file, offline } = exportViewsKit(facts);

describe('a mirror file read offline', () => {
  it('dates a mirror file without pulledAt by its newest tab (RL10)', async () => {
    const { pulledAt: _p, ...sync } = file.livediagramSync;
    const tabs = [
      { ...file.document.tabs[0]!, updatedAt: Date.UTC(2026, 9, 3) },
      { id: 'other-01', name: 'Other', elements: [], updatedAt: Date.UTC(2026, 9, 4) },
    ];
    const mirror = { ...file, document: { ...file.document, tabs }, livediagramSync: sync };
    const overview = await offline(
      ['document', 'view', 'shop.livediagram.json'],
      JSON.stringify(mirror),
    );
    expect(overview.out).toContain('edited 1d ago');
    const bare = { ...file, document: { ...file.document, tabs: [] }, livediagramSync: sync };
    const old = await offline(['document', 'view', 'shop.livediagram.json'], JSON.stringify(bare));
    expect(old.out).toContain('edited 1970-01-01');
  });
});
