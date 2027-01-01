// `export --all` (CLI29, E24) and a pull file read offline (CLI70), through the whole command: the suite every product
// CLI runs, over this CLI's formats and views.
import { describeExportViews } from '@liveworkspace/cli-kit/testing/suites/export-views';
import { ITEM } from '../item';
import { run } from '../main';
import { PULL_FILES } from '../sync/pull-file';
import { fakeIo } from '../testing/fake-io';

describeExportViews({
  item: ITEM,
  files: PULL_FILES,
  fakeIo,
  run,
  host: 'https://livedesign.app',
  fields: {},
  counted: { one: 'design', many: 'designs' },
  texts: [],
  drawn: 'SVG',
  unknownFormat: 'md',
  withoutAll: 'add --all',
  fileTabs: (flow) => [flow, { id: 'other-01', name: 'Other', elements: [] }],
  jsonView: ['layout', '--coarse'],
});
