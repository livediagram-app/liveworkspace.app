// Whose ids a snapshot shows (docs/specs/013-workspace/snapshots.md "Whose ids a reader sees"), for the owner, an Editor, a
// Participant and a Viewer, signed in and signed out: the contract every product's snapshot routes hold.
import type { ShapeElement } from '@livedocuments/document';
import {
  describeSnapshotReaders,
  threadOfEveryone,
} from '@liveworkspace/snapshots/testing/reader-roles';
import { redactCommentAuthorIds } from '../comments';
import { getTab, upsertTab } from '../db/tabs';
import { makeTestRouteContext } from '../routes/test-route-context';
import { sqliteD1 } from '../test-sqlite-d1';
import { initDocument } from './document-content';
import { serveDocumentSnapshots } from './document-snapshots';

const noted: ShapeElement = {
  id: 'b1',
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  commentThread: threadOfEveryone(),
};

describeSnapshotReaders(async (ownerId) => {
  const db = sqliteD1({});
  const { env } = db;
  await initDocument(env, 'A', {
    name: 'Plan',
    ownerId,
    teamId: null,
    source: null,
    savedAt: 1,
    createdAt: 1,
    presentation: null,
  });
  const save = async (elements: ShapeElement[]) => {
    await upsertTab(env, 'A', { id: 't1', name: 'One', elements }, 0);
  };
  const elements = async () => (await getTab(env, 'A', 't1'))!.elements;
  await save([noted]);

  return {
    send: (method, path, as) =>
      serveDocumentSnapshots(
        makeTestRouteContext(method, `/api/documents/A${path}`, {
          owner: as.id,
          accountUserId: as.id?.startsWith('user_') ? as.id : null,
          env,
          grant: {
            item: 'A',
            level: as.level,
            tab: null,
            sub: as.id ?? '',
            team: null,
            exp: 9_999_999_999,
            shareCode: as.id === ownerId ? null : 'CODE',
            token: 'signed',
          },
        }),
        async () => new Response('handled'),
      ),
    stored: elements,
    live: async (readerId) => redactCommentAuthorIds(await elements(), readerId),
    clear: () => save([]),
  };
});
