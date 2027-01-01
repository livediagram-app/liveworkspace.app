// @vitest-environment jsdom
import { describeChangesetFeed } from '@liveworkspace/editor-suites/changeset-feed-suite';
import { vi } from 'vitest';

// docs/specs/024-agents/blueprints/agent-changesets.md "The editor".

const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/changeset-feed-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock());
vi.mock('@/lib/telemetry', async () => (await suite()).telemetryMock());

import { useChangesetFeed } from './useChangesetFeed';
import * as ownVersionWrites from '@/lib/own-version-writes';
import { createRemoteOpJournal } from './save-baseline';

describeChangesetFeed({
  noun: 'document',
  useChangesetFeed,
  createRemoteOpJournal,
  reveals: true,
  ownVersionWrites,
});
