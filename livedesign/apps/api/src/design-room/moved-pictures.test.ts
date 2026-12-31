import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nodeDurableState } from '@liveworkspace/index-app/testing';
import { clearImageGrantCachesForTests } from '../db/image-grants';
import { upsertTab } from '../db/tabs';
import { mediaImages, tabWith } from '../db/test-image-fixtures';
import { mediaServiceFor, type TestMediaService } from '../test-media-service';
import type { Env } from '../types';
import { exportDesignCopy } from './design-content';
import { DesignRoom } from './design-room';
import { ensureSchema } from './design-room-content';

// A design moved into a team shows its pictures by the ids it always had (liveworkspace/docs/specs/006-media/media.md
// "Pictures follow their file", Work Tracker 2140), in the design's real room, against the real media service.

const PIC = '11111111-aaaa-4aaa-8aaa-111111111111';
const COPY = '22222222-bbbb-4bbb-8bbb-222222222222';
const OWNER = 'user_ada';
let media: TestMediaService;
let state: ReturnType<typeof nodeDurableState>;
let room: DesignRoom;

beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  clearImageGrantCachesForTests();
  state = nodeDurableState('D');
  const env = {} as Env;
  media = mediaServiceFor(env);
  room = new DesignRoom(state.state as unknown as DurableObjectState, env);
  room.bindDesign('D');
  ensureSchema(room);
  state.db.prepare('UPDATE design SET owner_id = ?, team_id = NULL, created_at = 1').run(OWNER);
  mediaImages(media, OWNER, [PIC]);
  await upsertTab(room.requireEnv(), 'D', tabWith('tab1', PIC), 0);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const serves = (id: string) => room.servesImage('D', id, null);
const join = (team: string) => room.takeHead({ owner: 'user_mover', team });
const sql = (query: string, ...values: string[]) => media.sql.prepare(query).run(...values);

describe('a design moved into a team', () => {
  it('shows a picture that moved with it, whoever it was remembered as', async () => {
    expect(await serves(PIC)).toBe(true);
    await join('t1');
    // Its room remembers the person who uploaded it, who is in no team here; the picture is the team's by now.
    sql("UPDATE images SET owner = 'team:t1' WHERE id = ?", PIC);
    expect(await serves(PIC)).toBe(true);
    const copy = (await exportDesignCopy(room.requireEnv(), 'D', null, null))!;
    expect(copy.grants).toEqual([PIC]);
  });

  it("shows its team's copy after the original is deleted, and a copy of it names that one", async () => {
    expect(await serves(PIC)).toBe(true);
    await join('t1');
    mediaImages(media, 'team:t1', [COPY]);
    sql('INSERT INTO moved_refs (document, image_id, held_id) VALUES (?, ?, ?)', 'D', PIC, COPY);
    sql('DELETE FROM images WHERE id = ?', PIC);
    expect(await serves(PIC)).toBe(true);
    const copy = (await exportDesignCopy(room.requireEnv(), 'D', null, null))!;
    expect(copy.grants).toEqual([COPY]);
    expect(copy.tabs[0]!.data).toContain(COPY);
    expect(copy.tabs[0]!.data).not.toContain(PIC);
  });

  it('still refuses a picture of nobody it may show', async () => {
    await join('t1');
    sql("UPDATE images SET owner = 'user_stranger' WHERE id = ?", PIC);
    expect(await serves(PIC)).toBe(false);
  });
});
