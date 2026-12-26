import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nodeDurableState } from '@liveworkspace/index-app/testing';
import { clearImageGrantCachesForTests } from '../db/image-grants';
import { upsertTab } from '../db/tabs';
import { mediaImages, tabWith } from '../db/test-image-fixtures';
import { mediaServiceFor, type TestMediaService } from '../test-media-service';
import type { Env } from '../types';
import { exportDocumentCopy } from './document-content';
import { DocumentRoom } from './document-room';
import { ensureSchema } from './document-room-content';

// A knowledgebase that leaves its team keeps showing the team's pictures it places (liveworkspace/docs/specs/006-media/media.md
// "Team galleries", "Leaving a team"), in the knowledgebase's real room, against the real media service: whichever way it
// left, whoever opens it next, and nothing it did not place then.

const OWNER = 'user_ada';
let media: TestMediaService;
let state: ReturnType<typeof nodeDurableState>;
let room: DocumentRoom;

beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  clearImageGrantCachesForTests();
  state = nodeDurableState('D');
  const env = {} as Env;
  media = mediaServiceFor(env);
  room = new DocumentRoom(state.state as unknown as DurableObjectState, env);
  room.bindDocument('D');
  ensureSchema(room);
  state.db.prepare("UPDATE document SET owner_id = ?, team_id = 't1', created_at = 1").run(OWNER);
  mediaImages(media, 'team:t1', ['t1pic', 't1other']);
  mediaImages(media, 'team:t2', ['t2pic']);
  await upsertTab(room.requireEnv(), 'D', tabWith('tab1', 't1pic', 't2pic'), 0);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const serves = (id: string) => room.servesImage('D', id, null);
const leave = (team: string | null, owner = OWNER) => room.takeHead({ owner, team });

describe('a knowledgebase leaving its team', () => {
  it.each([null, 't9'])('keeps showing the pictures it places from it (to %s)', async (to) => {
    expect(await serves('t1pic')).toBe(true);
    await leave(to);
    expect(await serves('t1pic')).toBe(true);
    // Another team's picture pasted into it still serves nothing.
    expect(await serves('t2pic')).toBe(false);
    // A copy carries it, and a drawing inlines it, by the same rule.
    expect((await exportDocumentCopy(room.requireEnv(), 'D', null, null))!.images).toEqual([
      't1pic',
    ]);
  });

  it("keeps them for whoever deleted the team, and once the team's people are gone", async () => {
    await leave(null, 'user_admin');
    expect(await serves('t1pic')).toBe(true);
  });

  it('serves none of the old team’s pictures added afterwards', async () => {
    await leave(null);
    await upsertTab(room.requireEnv(), 'D', tabWith('tab1', 't1pic', 't1other'), 0);
    expect(await serves('t1other')).toBe(false);
    // A later grant that says the same thing grants nothing either.
    await leave(null);
    expect(await serves('t1other')).toBe(false);
  });

  it('asks and writes nothing while the team has not changed', async () => {
    await leave('t1');
    media.calls.length = 0;
    await leave('t1');
    expect(media.calls).toEqual([]);
    expect(state.db.prepare('SELECT * FROM image_grants').all()).toEqual([]);
  });

  it('leaves the team only once its pictures are kept: a media service out of reach is asked again', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const service = globalThis.fetch;
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('unreached');
    });
    await leave(null);
    expect(warn).toHaveBeenCalled();
    vi.stubGlobal('fetch', service);
    expect(await serves('t1pic')).toBe(true);
    await leave(null);
    expect(state.db.prepare('SELECT team_id FROM document').get()).toEqual({ team_id: null });
    expect(await serves('t1pic')).toBe(true);
  });
});
