import { describe, expect, it } from 'vitest';
import { showsMadeWith, type MadeWithSession } from './made-with';

// liveworkspace/docs/specs/022-interface-design/made-with.md "Who sees it".
const visitor: MadeWithSession = {
  isOwner: false,
  shareCode: 'ABC',
  community: false,
  signedIn: false,
  canEdit: false,
  teamId: null,
  teamIds: [],
};

describe('showsMadeWith', () => {
  it('shows to a signed-out link visitor at any role', () => {
    expect(showsMadeWith(visitor)).toBe(true);
    expect(showsMadeWith({ ...visitor, canEdit: true })).toBe(true);
  });

  it('shows to a Community reader, who carries no code', () => {
    expect(showsMadeWith({ ...visitor, shareCode: null, community: true })).toBe(true);
  });

  it('never shows in the editor itself: the owner, or someone in by their own access', () => {
    expect(showsMadeWith({ ...visitor, isOwner: true })).toBe(false);
    expect(showsMadeWith({ ...visitor, shareCode: null, signedIn: true })).toBe(false);
    expect(showsMadeWith({ ...visitor, shareCode: null })).toBe(false);
  });

  it('never shows to a signed-in Editor', () => {
    expect(showsMadeWith({ ...visitor, signedIn: true, canEdit: true })).toBe(false);
  });

  it('shows to a signed-in Viewer outside the item team, never to a member of it', () => {
    expect(showsMadeWith({ ...visitor, signedIn: true })).toBe(true);
    expect(showsMadeWith({ ...visitor, signedIn: true, teamId: 't1', teamIds: ['t2'] })).toBe(true);
    expect(showsMadeWith({ ...visitor, signedIn: true, teamId: 't1', teamIds: ['t1'] })).toBe(
      false,
    );
  });
});
