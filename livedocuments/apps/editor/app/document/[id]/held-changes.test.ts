// @vitest-environment jsdom
import { describeHeldChanges } from '@liveworkspace/editor-suites/held-changes-suite';

// liveworkspace/docs/specs/011-workbench/two-people-one-element.md "When only the live connection is down".

describeHeldChanges(async () => {
  const { MUTATION_OP_KINDS } = await import('@livedocuments/api-schema');
  const { receiveRoomOp } = await import('./room-op-receive');
  return {
    receive: (op, options) =>
      receiveRoomOp('peer', op, {} as never, options, { current: new Map() }),
    ...(await import('@/lib/api/room')),
    MUTATION_OP_KINDS,
    ...(await import('./room-op-apply')),
    ...(await import('./tab-save-flow')),
    ...(await import('./rebase-local-edits')),
    ...(await import('./save-baseline')),
    away: await import('@liveworkspace/workbench/lib/away-edits'),
    ownWrites: await import('@liveworkspace/workbench/lib/own-writes'),
    stamps: await import('@liveworkspace/workbench/lib/api/tab-stamps'),
  };
});
