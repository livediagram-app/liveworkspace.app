import { describeViewerIds } from '@liveworkspace/api-kit/testing/room-suites';
import { vi } from 'vitest';

const { store } = vi.hoisted(() => ({
  store: { data: '{"elements":[]}', rev: 0 } as { data: string | null; rev: number },
}));
vi.mock('./db', async (orig) => ({
  ...(await orig<typeof import('./db')>()),
  getTabRow: async () =>
    store.data === null ? null : { data: store.data, rev: store.rev, updatedAt: 0 },
}));

import { DocumentRoom } from './document-room/document-room';

// The ids a Viewer sees in the realtime room (docs/specs/013-workspace/share-roles.md "Ids a Viewer sees"): the suite
// every product's room runs.
describeViewerIds({ Room: DocumentRoom, idKey: 'documentId', store });
