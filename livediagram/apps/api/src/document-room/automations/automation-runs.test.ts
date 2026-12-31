import { describeAutomationRuns } from '@liveworkspace/api-core/testing/automation-runs-suite';
import { expect, vi } from 'vitest';
import { SNAPSHOT_REVERTED_CLOSE } from '@livediagram/api-schema';
import { readGeneration } from '@liveworkspace/snapshots/server';
import { world } from './test-automation-world';

// The owner's day of emails to typed-in addresses, as accounts would answer it: room for all of them.
vi.mock('@liveworkspace/index-app', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/index-app')>()),
  accountsAllowance: () => async (asked: { count: number }) => asked.count,
}));

describeAutomationRuns(world, {
  connect: async (w, level, name) => w.connect(level, name, level === 'edit'),
  generation: (env, id) => readGeneration((env as { DOCUMENT_DB: D1Database }).DOCUMENT_DB, id),
  revertedClose: SNAPSHOT_REVERTED_CLOSE,
  addsTabs: {
    template: 'retrospective',
    blank: 'blank',
    noun: 'canvas',
    drawn: ({ count }) => expect(count).toBeGreaterThan(0),
  },
  versions: null,
  outlines: true,
});
