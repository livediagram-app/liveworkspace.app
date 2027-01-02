// @vitest-environment jsdom
import { MAX_SELECTION_IDS } from '@liveknowledge/api-schema';
import { describePresenceBroadcast } from '@liveworkspace/editor-suites/presence-broadcast-suite';
import { createOwnElementWrites, holdOwnRoomWrites } from './own-element-writes';
import { usePresenceBroadcast } from './usePresenceBroadcast';

// docs/specs/024-agents/agent-changesets.md "Held elements", over this editor's own writes.
describePresenceBroadcast({
  noun: 'document',
  MAX_SELECTION_IDS,
  usePresenceBroadcast,
  createOwnElementWrites,
  holdWrite: (writes, tabId, element) =>
    holdOwnRoomWrites(
      writes,
      element ? [{ kind: 'el', tabId, op: { kind: 'update', element } } as never] : [],
    ),
});
