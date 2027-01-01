// @vitest-environment jsdom
import { describeKeepWords } from '@liveworkspace/editor-suites/keep-words-suite';
import { rebaseLocalEdits } from './rebase-local-edits';
import { receiveRoomOp } from './room-op-receive';
import {
  baselineAfterSave,
  closeSaveWindow,
  createRemoteOpJournal,
  openSaveWindow,
} from './save-baseline';
import { prepareTabSave } from './tab-save-flow';

// liveworkspace/docs/specs/011-workbench/two-people-one-element.md.

describeKeepWords({
  receive: (op, options) => receiveRoomOp('peer', op, {} as never, options, { current: new Map() }),
  prepareTabSave: (before, tab, writes) => prepareTabSave(before, tab, writes),
  rebaseLocalEdits,
  createRemoteOpJournal,
  openSaveWindow,
  closeSaveWindow,
  baselineAfterSave,
});
