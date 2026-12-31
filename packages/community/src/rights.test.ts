// Who may publish, edit and remove, by role (liveworkspace/docs/specs/007-community/community.md "Who may publish, edit
// and remove").
import { describe, expect, it } from 'vitest';
import { communityOfferedOn, communityRefusal, communityRights } from './rights';

const member = { joined: true, admin: false, publishing: true, putAway: false };
const admin = { ...member, admin: true };
// Runs the organisation without being in the team.
const entered = { ...admin, joined: false };
const outside = { ...member, joined: false };
const own = { own: true, state: 'listed' } as const;
const others = { own: false, state: 'listed' } as const;

describe('publishing', () => {
  it('is any joined member’s, and nobody else’s', () => {
    expect(communityRights(member, null)).toEqual({ publish: true, edit: false, remove: false });
    expect(communityRights(admin, null).publish).toBe(true);
    expect(communityRights(entered, null).publish).toBe(false);
    expect(communityRights(outside, null).publish).toBe(false);
  });

  it('says why not: outside the space first, then put away, then the organisation', () => {
    expect(communityRefusal(member)).toBeNull();
    expect(communityRefusal({ ...outside, publishing: false })).toBe('not_in_space');
    expect(communityRefusal({ ...member, putAway: true, publishing: false })).toBe('put_away');
    expect(communityRefusal({ ...admin, publishing: false })).toBe('organisation_off');
  });

  it('is over once the file has a post', () => {
    expect(communityRights(member, others).publish).toBe(false);
  });
});

describe('the listing and the post', () => {
  it('lets only its publisher edit, and them or an admin remove', () => {
    expect(communityRights(member, own)).toEqual({ publish: false, edit: true, remove: true });
    expect(communityRights(member, others)).toEqual({ publish: false, edit: false, remove: false });
    expect(communityRights(admin, others)).toEqual({ publish: false, edit: false, remove: true });
    expect(communityRights(entered, others).remove).toBe(true);
  });

  it('keeps Remove while publishing is off, and stops Edit', () => {
    const off = { ...member, publishing: false };
    expect(communityRights(off, own)).toEqual({ publish: false, edit: false, remove: true });
    expect(communityRights({ ...off, admin: true }, others).remove).toBe(true);
  });

  it('is final for everyone once hidden after reports', () => {
    for (const who of [member, admin])
      expect(communityRights(who, { own: true, state: 'hidden' })).toEqual({
        publish: false,
        edit: false,
        remove: false,
      });
  });
});

describe('communityOfferedOn', () => {
  it('is for the person’s own items and their spaces’, never one reached by a link', () => {
    const on = (item: Parameters<typeof communityOfferedOn>[0], signedIn = true) =>
      communityOfferedOn(item, 'user_a', signedIn);
    expect(on({ ownerId: 'user_a' })).toBe(true);
    expect(on({ ownerId: 'user_b', teamId: 'team_1' })).toBe(true);
    expect(on({ ownerId: 'user_b', teamId: 'my_user_b' })).toBe(true);
    expect(on({ ownerId: 'user_b' })).toBe(false);
    expect(on({ ownerId: 'user_b', teamId: 'team_1', sharedVia: 'CODE' })).toBe(false);
    // A guest: on their own alone.
    expect(on({ ownerId: 'user_a' }, false)).toBe(true);
    expect(on({ ownerId: 'user_a', teamId: 'team_1' }, false)).toBe(false);
  });
});
