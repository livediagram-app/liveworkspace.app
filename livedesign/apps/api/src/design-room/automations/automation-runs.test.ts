import { describeAutomationRuns } from '@liveworkspace/api-core/testing/automation-runs-suite';
import { expect, vi } from 'vitest';
import { SNAPSHOT_REVERTED_CLOSE } from '@livedesign/api-schema';
import { readGeneration } from '@liveworkspace/snapshots/server';
import { world } from './test-automation-world';

// The owner's day of emails to typed-in addresses, as accounts would answer it: room for all of them.
vi.mock('@liveworkspace/index-app', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/index-app')>()),
  accountsAllowance: () => async (asked: { count: number }) => asked.count,
}));

describeAutomationRuns(world, {
  generation: (env, id) => readGeneration((env as { DESIGN_DB: D1Database }).DESIGN_DB, id),
  revertedClose: SNAPSHOT_REVERTED_CLOSE,
  addsTabs: {
    template: 'blank-logo',
    blank: 'blank-logo',
    noun: 'design',
    drawn: ({ data }) => expect(data).toContain('"pages"'),
  },
  versions: null,
  outlines: true,
});
