// Whose ids a snapshot shows (docs/specs/013-workspace/snapshots.md "Whose ids a reader sees"), for the owner, an Editor, a
// Participant and a Viewer, signed in and signed out: the contract every product's snapshot routes hold.
import type { Element } from '@liveplanner/project';
import {
  describeSnapshotReaders,
  threadOfEveryone,
} from '@liveworkspace/snapshots/testing/reader-roles';
import { redactCommentAuthorIds } from '../comments';
import { getTab, upsertTab } from '../db/tabs';
import { makeTestRouteContext } from '../routes/test-route-context';
import { sqliteD1 } from '../test-sqlite-d1';
import { servePlanSnapshots } from './plan-snapshots';

const noted: Element = {
  id: 'b1',
  type: 'shape',
  shape: 'square',
  x: 0,
  y: 0,
  width: 100,
  height: 100,
  commentThread: threadOfEveryone(),
};

// A Sheet's cells carry threads of their own.
const sheet: Element = {
  id: 's1',
  type: 'shape',
  shape: 'plan-sheet',
  x: 0,
  y: 200,
  width: 300,
  height: 100,
  planSheet: { sheetId: 'sheet0001' },
  cellComments: { 'r001:c001': threadOfEveryone('cell-') },
};

describeSnapshotReaders(async (ownerId) => {
  const db = sqliteD1({});
  const { env } = db;
  db.sql.exec(
    `INSERT INTO test_plans (id, owner_id, name, shareable, saved_at, created_at) VALUES ('A', '${ownerId}', 'Roadmap', 0, 1, 1)`,
  );
  const save = async (elements: Element[]) => {
    await upsertTab(env, 'A', { id: 't1', name: 'One', elements }, 0);
  };
  const elements = async () => (await getTab(env, 'A', 't1'))!.elements;
  await save([noted, sheet]);

  return {
    send: (method, path, as) =>
      servePlanSnapshots(
        makeTestRouteContext(method, `/api/projects/A${path}`, {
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
