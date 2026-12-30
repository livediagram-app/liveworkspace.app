import { describe, expect, it, vi } from 'vitest';
import {
  galleryTeamIn,
  pickerTeamGallery,
  readsMyWorkPicture,
  readsTeamPicture,
  requestGalleryOf,
  teamGalleryOwner,
  teamOfGalleryOwner,
  uploadGalleryOf,
  type UploadItemGrantLike,
} from './team-gallery';
import { uploaderScope } from './payer';

// A team's gallery (media.md "Team galleries"): who acts for it, and which gallery an upload goes to.

const teams = [
  { id: 't1', name: 'Design', role: 'admin' },
  { id: 't2', name: 'Ops', role: 'member' },
];

describe('team galleries', () => {
  it('names a team gallery and reads it back', () => {
    expect(teamGalleryOwner('t1')).toBe('team:t1');
    expect(teamOfGalleryOwner('team:t1')).toBe('t1');
    expect(teamOfGalleryOwner('team:')).toBeNull();
    expect(teamOfGalleryOwner('user_ada')).toBeNull();
    expect(teamOfGalleryOwner(null)).toBeNull();
    // Its storage is the team's tier.
    expect(uploaderScope(teamGalleryOwner('t1'))).toBe('t:t1');
  });

  it('holds a team for its members only, admins apart', () => {
    expect(galleryTeamIn(teams, 't1')).toEqual({ id: 't1', name: 'Design', admin: true });
    expect(galleryTeamIn(teams, 't2')).toEqual({ id: 't2', name: 'Ops', admin: false });
    expect(galleryTeamIn([{ id: 't3' }], 't3')).toEqual({ id: 't3', name: '', admin: false });
    expect(galleryTeamIn(teams, 't9')).toBeNull();
    expect(galleryTeamIn(null, 't1')).toBeNull();
    expect(galleryTeamIn(teams, null)).toBeNull();
  });

  const upload = (team: string | null, grant: UploadItemGrantLike | null) => {
    const read = vi.fn(async () => teams);
    return {
      read,
      answer: uploadGalleryOf({ own: 'user_ada', team, item: async () => grant, teams: read }),
    };
  };

  it("sends ?team= to the team's gallery for a member, and refuses anyone else", async () => {
    expect((await upload('t2', null).answer)?.owner).toBe('team:t2');
    expect(await upload('t9', null).answer).toBeNull();
  });

  it("sends an upload for a team's item, by someone who may add to it, to the team", async () => {
    expect((await upload(null, { level: 'edit', team: 't1' }).answer)?.owner).toBe('team:t1');
    expect((await upload(null, { level: 'participate', team: 't2' }).answer)?.team?.id).toBe('t2');
  });

  it("keeps every other upload in the uploader's own gallery, reading no teams for it", async () => {
    const others: (UploadItemGrantLike | null)[] = [
      null,
      { level: 'edit', team: null },
      { level: 'view', team: 't1' },
      { level: 'edit', team: 't1', trashed: true },
    ];
    for (const grant of others) {
      const { read, answer } = upload(null, grant);
      expect(await answer).toEqual({ owner: 'user_ada', team: null });
      expect(read).not.toHaveBeenCalled();
    }
    // A team's item the caller is not in (a share link's Editor): their own.
    expect(await upload(null, { level: 'edit', team: 't9' }).answer).toEqual({
      owner: 'user_ada',
      team: null,
    });
  });

  it('opens a requested team gallery to members alone', async () => {
    const read = async () => teams;
    expect(await requestGalleryOf({ own: 'user_ada', team: null, teams: read })).toEqual({
      owner: 'user_ada',
      team: null,
    });
    expect((await requestGalleryOf({ own: 'user_ada', team: 't1', teams: read }))?.owner).toBe(
      'team:t1',
    );
    expect(await requestGalleryOf({ own: 'user_ada', team: 't9', teams: read })).toBeNull();
    expect(await readsTeamPicture('team:t2', read)).toBe(true);
    expect(await readsTeamPicture('team:t9', read)).toBe(false);
    expect(await readsTeamPicture('user_bob', read)).toBe(false);
  });

  it("lists a team item's gallery for a picker, for members only", async () => {
    const read = async () => teams;
    const list = vi.fn(async (owner: string) => (owner === 'team:t1' ? ['a'] : null));
    const on = (grant: UploadItemGrantLike | null) =>
      pickerTeamGallery({ item: async () => grant, teams: read, list });
    expect(await on({ level: 'view', team: 't1' })).toEqual({
      id: 't1',
      name: 'Design',
      images: ['a'],
    });
    expect(await on({ level: 'edit', team: 't2' })).toBeNull();
    expect(await on({ level: 'edit', team: 't9' })).toBeNull();
    expect(await on({ level: 'edit', team: 't1', trashed: true })).toBeNull();
    expect(await on({ level: 'edit', team: null })).toBeNull();
    expect(await on(null)).toBeNull();
  });

  // media.md "A shared My Work": `user_ada`'s, with Bea added.
  describe("someone's My Work", () => {
    const beas = [...teams, { id: 'my_user_ada', name: 'My Work', role: 'admin' }];
    const item: UploadItemGrantLike = { level: 'edit', team: null, owner: 'user_ada' };
    const upload = (own: string, grant: UploadItemGrantLike, claim: typeof beas = beas) =>
      uploadGalleryOf({ own, team: null, item: async () => grant, teams: async () => claim });

    it("takes a member's upload for an item in it into the owner's gallery, which pays for it", async () => {
      const mine = { owner: 'user_bea', team: null };
      expect(await upload('user_bea', item)).toEqual({
        owner: 'user_ada',
        team: null,
        shared: true,
      });
      // Its owner's own, someone with only a link, a viewer, and an item in the Trash.
      expect(await upload('user_ada', item)).toEqual({ owner: 'user_ada', team: null });
      expect(await upload('user_cy', item, teams)).toEqual({ ...mine, owner: 'user_cy' });
      expect(await upload('user_bea', { ...item, level: 'view' })).toEqual(mine);
      expect(await upload('user_bea', { ...item, trashed: true })).toEqual(mine);
    });

    it("never shows its owner's gallery to anyone it was shared with, an admin included", async () => {
      const read = async () => beas;
      expect(
        await requestGalleryOf({ own: 'user_bea', team: 'my_user_ada', teams: read }),
      ).toBeNull();
      expect(await readsTeamPicture('user_ada', read)).toBe(false);
      expect(await readsTeamPicture('team:my_user_ada', read)).toBe(false);
    });

    it('serves a picture just added to an item there, only through that item and only to an editor of it', async () => {
      const reads = (
        owner: string,
        grant: UploadItemGrantLike | null,
        claim: typeof beas | null = beas,
      ) => readsMyWorkPicture(owner, claim, async () => grant);
      expect(await reads('user_ada', item)).toBe(true);
      expect(await reads('user_ada', null)).toBe(false);
      expect(await reads('user_ada', { ...item, level: 'view' })).toBe(false);
      expect(await reads('user_ada', { ...item, trashed: true })).toBe(false);
      expect(await reads('user_ada', { ...item, owner: 'user_bea' })).toBe(false);
      expect(await reads('user_ada', { ...item, team: 't1' })).toBe(false);
      expect(await reads('user_cy', { ...item, owner: 'user_cy' })).toBe(false);
      expect(await reads('user_ada', item, teams)).toBe(false);
      expect(await reads('user_ada', item, null)).toBe(false);
    });
  });
});
