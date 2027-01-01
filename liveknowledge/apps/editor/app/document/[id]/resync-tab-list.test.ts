import { describeResyncTabList } from '@liveworkspace/editor-suites/resync-tab-list-suite';
import { applyTabList, applyTabListOnScreen, tabListOf } from './resync-tab-list';

// docs/specs/012-collaboration/resync-without-reload.md "The tab list", over this editor's own meta op.
describeResyncTabList({
  noun: 'document',
  tabListOf,
  applyTabList,
  applyTabListOnScreen,
  rowExtras: { parent: null },
  element: { id: 'e', type: 'shape', shape: 'square', x: 0, y: 0, width: 1, height: 1 },
});
