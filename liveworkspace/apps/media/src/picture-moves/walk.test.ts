// The one-time walk of pictures uploaded before files took theirs along (liveworkspace/docs/specs/006-media/media.md "Pictures
// follow their file", "Files already moved"): each goes to the team whose items place it, or is copied there; no answer
// moves nothing.
import { beforeEach, describe, expect, it } from 'vitest';
import { followFilesDaily, walkPictures } from './run';
import { PICTURES_PAGE } from './settle';
import { world, type World } from './testing';

const MINE = 'user_a';
const TEAM = 'team:team_1';

let w: World;
beforeEach(() => {
  w = world();
  w.members.add('team_1/user_a').add('team_2/user_a');
});

describe('the walk of older pictures', () => {
  it("moves a member's picture one team's items alone place, and copies one placed elsewhere too", async () => {
    w.file('t1', 'team_1');
    w.file('t1b', 'team_1');
    w.file('t2', 'team_2');
    w.file('own', null);
    w.file('plan', 'team_1');
    const moved = w.picture(MINE, ['t1', ['livedocuments.app', 't1b']]);
    const alsoPersonal = w.picture(MINE, ['t1', 'own']);
    const twoTeams = w.picture(MINE, ['t1', 't2']);
    const odd = w.picture(MINE, ['t1', 'doc:odd']);
    const nowhere = w.picture(MINE, []);
    const inPlan = w.picture(MINE, [['liveplanner.app', 'plan']]);
    const inLibrary = w.picture(MINE, [['library', 'lib_1']]);
    const unknown = w.picture(MINE, ['gone']);
    const guest = w.picture('guest:abc', ['t1']);

    expect(await walkPictures(w.env)).toMatchObject({ done: true, moved: 1, copied: 4 });
    expect(w.owner(moved)).toBe(TEAM);
    expect(w.gallery(MINE)).toEqual(
      [alsoPersonal, twoTeams, odd, nowhere, inPlan, inLibrary, unknown].sort(),
    );
    expect(w.owner(guest)).toBe('guest:abc');
    expect(w.gallery(TEAM)).toHaveLength(4);
    expect(w.gallery('team:team_2')).toHaveLength(1);
    expect(w.holds('own')).toEqual([alsoPersonal]);

    // Finished: the next run asks nothing.
    const { teams } = w.calls;
    expect(await walkPictures(w.env)).toMatchObject({ done: true, looked: 0 });
    expect(w.calls.teams).toBe(teams);
  });

  it('uses what the team already has, and lets the one left with no use go', async () => {
    w.file('t1', 'team_1');
    const had = w.picture(TEAM, [], 'same');
    const p = w.picture(MINE, ['t1'], 'same');
    await walkPictures(w.env);
    expect(w.holds('t1')).toEqual([had]);
    expect(w.owner(p)).toBe('left:user_a');
  });

  it('copies the picture of someone who left the team only for an item still theirs', async () => {
    w.members.clear();
    w.file('theirs', 'team_1', 'user_b');
    w.file('other', 'team_1', MINE);
    const p = w.picture('user_b', ['theirs']);
    const q = w.picture('user_b', ['other']);
    await walkPictures(w.env);
    expect(w.owner(p)).toBe('user_b');
    expect(w.holds('theirs')).toEqual(w.gallery(TEAM));
    expect(w.holds('other')).toEqual([q]);
  });

  it('leaves pictures uploaded after it first ran', async () => {
    w.file('t1', 'team_1');
    w.down.index = true;
    w.picture(MINE, ['t1']);
    expect(await walkPictures(w.env)).toMatchObject({ stopped: true, done: false });
    w.down.index = false;
    const later = w.picture(MINE, ['t1']);
    w.sql.prepare('UPDATE images SET created_at = ? WHERE id = ?').run(Date.now() + 60_000, later);
    expect(await walkPictures(w.env)).toMatchObject({ moved: 1, done: true });
    expect(w.owner(later)).toBe(MINE);
  });

  it('keeps its place when accounts gives no answer', async () => {
    w.file('t1', 'team_1');
    const p = w.picture(MINE, ['t1']);
    w.down.accounts = true;
    expect(await walkPictures(w.env)).toMatchObject({ stopped: true, moved: 0 });
    expect(w.owner(p)).toBe(MINE);
    w.down.accounts = false;
    expect(await walkPictures(w.env)).toMatchObject({ moved: 1, done: true });
  });

  it('waits for an index that names owners', async () => {
    const p = w.picture(MINE, ['t1']);
    w.items.set('t1', { team: 'team_1' } as never);
    expect(await walkPictures(w.env)).toMatchObject({ stopped: true, done: false });
    w.file('t1', 'team_1');
    expect(await walkPictures(w.env)).toMatchObject({ moved: 1, done: true });
    expect(w.owner(p)).toBe(TEAM);
  });

  it('walks more than a page, asking at most a hundred items a call', async () => {
    const n = PICTURES_PAGE + 5;
    for (let i = 0; i < n; i += 1) {
      w.file(`doc_${i}`, 'team_1');
      w.picture(MINE, [`doc_${i}`]);
    }
    expect(await walkPictures(w.env)).toMatchObject({ looked: n, moved: n, done: true });
    expect(w.gallery(TEAM)).toHaveLength(n);
  });

  it('runs daily after the moves a call missed, and is skipped without its key', async () => {
    w.file('doc', null);
    const missed = w.picture(MINE, ['doc']);
    w.move('doc', 'team_2');
    w.file('old', 'team_1');
    const old = w.picture(MINE, ['old']);
    await followFilesDaily(w.env);
    expect(w.owner(missed)).toBe('team:team_2');
    expect(w.owner(old)).toBe(TEAM);
    expect(await walkPictures({ ...w.env, INDEX_KEY_MEDIA: undefined })).toEqual({ skipped: true });
  });
});
