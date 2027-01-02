// @vitest-environment jsdom
import { describeRoomResync } from '@liveworkspace/editor-suites/room-resync-suite';
import { vi } from 'vitest';

// docs/specs/012-collaboration/resync-without-reload.md, over this editor's own save baseline and api.
const suite = vi.hoisted(() => () => import('@liveworkspace/editor-suites/room-resync-suite'));
vi.mock('@/lib/api-client', async () => (await suite()).apiClientMock('document'));
vi.mock('@/lib/telemetry', () => ({ track: () => {} }));

import { createRemoteOpJournal, foldRemoteOpIntoBaseline } from './save-baseline';
import { useRoomResync } from './useRoomResync';

describeRoomResync({
  noun: 'document',
  useRoomResync,
  createRemoteOpJournal,
  foldRemoteOpIntoBaseline,
  sharedNamesItem: false,
});
