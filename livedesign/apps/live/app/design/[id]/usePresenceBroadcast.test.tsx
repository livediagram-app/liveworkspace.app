// @vitest-environment jsdom
import { MAX_SELECTION_IDS } from '@livedesign/api-schema';
import { describePresenceBroadcast } from '@liveworkspace/editor-suites/presence-broadcast-suite';
import {
  createOwnElementWrites,
  holdOwnWrites,
} from '@liveworkspace/workbench/lib/own-element-writes';
import { usePresenceBroadcast } from './usePresenceBroadcast';

// docs/specs/024-agents/agent-changesets.md "Held elements", over this editor's own writes.
describePresenceBroadcast({
  noun: 'design',
  MAX_SELECTION_IDS,
  usePresenceBroadcast,
  createOwnElementWrites,
  holdWrite: (writes, tabId, element) =>
    holdOwnWrites(writes, tabId, element ? [{ kind: 'update', element } as never] : []),
});
