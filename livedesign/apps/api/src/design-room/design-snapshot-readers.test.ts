// Whose ids a snapshot shows (docs/specs/013-workspace/snapshots.md "Whose ids a reader sees"), for the owner, an Editor, a
// Participant and a Viewer, signed in and signed out: the contract every product's snapshot routes hold.
import type { ShapeElement } from '@livedesign/design';
import {
  describeSnapshotReaders,
  threadOfEveryone,
} from '@liveworkspace/snapshots/testing/reader-roles';
import { redactCommentAuthorIds } from '../comments';
import { mainsForReader } from '../component-redact';
import { putComponent, readComponents } from '../db/components';
import { getTab, upsertTab } from '../db/tabs';
import { makeTestRouteContext } from '../routes/test-route-context';
import { sqliteD1 } from '../test-sqlite-d1';
import { initDesign } from './design-content';
import { serveDesignSnapshots } from './design-snapshots';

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

const main = (elements: ShapeElement[]) => ({
  id: 'c1',
  name: 'Card',
  width: 100,
  height: 100,
  elements,
  updatedAt: 1,
});

describeSnapshotReaders(async (ownerId) => {
  const db = sqliteD1({});
  const { env } = db;
  await initDesign(env, 'A', {
    name: 'Plan',
    ownerId,
    teamId: null,
    source: null,
    opensIn: null,
    tabKind: null,
    savedAt: 1,
    createdAt: 1,
  });
  const save = async (elements: ShapeElement[]) => {
    await upsertTab(env, 'A', { id: 't1', name: 'One', elements }, 0);
  };
  const elements = async () => (await getTab(env, 'A', 't1'))!.elements;
  await save([noted]);
  await putComponent(env, main([{ ...noted, commentThread: threadOfEveryone('main-') }]));
  return {
    send: (method, path, as) =>
      serveDesignSnapshots(
        makeTestRouteContext(method, `/api/designs/A${path}`, {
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
    stored: async () => [await elements(), await readComponents(env)],
    live: async (readerId) => [
      redactCommentAuthorIds(await elements(), readerId),
      mainsForReader(await readComponents(env), {
        community: false,
        redactFor: readerId,
        role: 'edit',
      }),
    ],
    clear: async () => {
      await save([]);
      await putComponent(env, main([]));
    },
  };
});
