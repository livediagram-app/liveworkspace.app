// A site's ownerId is a credential, not a label, for a guest owner it IS
// the X-Owner-Id bearer value, and /api/migrate will move that owner's entire
// workspace to whoever presents it. So "who gets to see it" is a security
// rule, and it gets a suite of its own rather than living inside one route's.
import { describe, expect, it } from 'vitest';
import { redactSiteForCommunity, redactSiteForReader, redactSiteForScope } from './redact-site';
import type { SiteDTO } from './types';

// A guest-owned design: the owner id is the UUID that identifies that
// browser, which is exactly the value that must not travel.
const GUEST_OWNER = '0f5ca4af-9a8a-4a60-be5e-1179e5555880';
const liveDoc = {
  id: 'd1',
  ownerId: GUEST_OWNER,
  name: 'Plan',
  shareCode: 'EDITCODE',
} as SiteDTO;

describe('redactSiteForReader', () => {
  it('hands the owner their own id back untouched', () => {
    // Same object, not a copy: the owner path is the hot one (every editor
    // load) and there is nothing to rewrite.
    expect(redactSiteForReader(liveDoc, GUEST_OWNER, null)).toBe(liveDoc);
  });

  it('blanks it for a share-link visitor', () => {
    const out = redactSiteForReader(liveDoc, 'some-other-guest', null);
    expect(out.ownerId).toBe('');
    // Everything else survives: the visitor still needs the site.
    expect(out.id).toBe('d1');
    expect(out.name).toBe('Plan');
  });

  // The primary share code is the site's OLDEST link, of any role. Handing
  // it to a view-link visitor handed them an edit link.
  it('withholds the primary share code from a share-link visitor', () => {
    expect(redactSiteForReader(liveDoc, 'some-other-guest', null).shareCode).toBeNull();
    expect(redactSiteForReader(liveDoc, null, null).shareCode).toBeNull();
  });

  it('hands the owner their primary share code', () => {
    expect(redactSiteForReader(liveDoc, GUEST_OWNER, null).shareCode).toBe('EDITCODE');
  });

  it('blanks it for an unidentified caller', () => {
    expect(redactSiteForReader(liveDoc, null, null).ownerId).toBe('');
  });

  it('never mutates the row it was handed', () => {
    redactSiteForReader(liveDoc, null, null);
    expect(liveDoc.ownerId).toBe(GUEST_OWNER);
  });

  it('does not let an empty caller match an empty ownerId', () => {
    // Belt and braces on the `caller &&` guard: an already-blank row must not
    // read as "this caller is the owner" for a caller with no identity, which
    // a bare `caller === ownerId` would.
    const blanked = { ...liveDoc, ownerId: '' } as SiteDTO;
    expect(redactSiteForReader(blanked, '', null).ownerId).toBe('');
    expect(redactSiteForReader(blanked, null, null).ownerId).toBe('');
  });

  it('blanks a string that is merely similar', () => {
    expect(redactSiteForReader(liveDoc, `${GUEST_OWNER} `, null).ownerId).toBe('');
    expect(redactSiteForReader(liveDoc, GUEST_OWNER.toUpperCase(), null).ownerId).toBe('');
  });
});

// docs/specs/013-workspace/tab-scoped-share-links.md. A scoped visitor's copy of the site keeps every
// tab in place, so the bar can draw a "Not shared" pill for it, but nothing about a
// tab outside their scope beyond its id and position.
describe('redactSiteForScope', () => {
  const tabs = [
    { id: 't1', siteId: 'd1', name: 'Pricing', orderIndex: 0, updatedAt: 5, folder: 'Money' },
    { id: 't2', siteId: 'd1', name: 'Roadmap', orderIndex: 1, updatedAt: 6 },
  ];
  const full = { ...liveDoc, tabs } as SiteDTO;

  it('marks every tab outside the scope out of scope, keeping only id and position', () => {
    const out = redactSiteForScope(full, 't2');
    expect(out.tabs[0]).toEqual({
      id: 't1',
      siteId: 'd1',
      name: '',
      orderIndex: 0,
      updatedAt: 0,
      outOfScope: true,
    });
  });

  it('leaves the scoped tab as it is', () => {
    expect(redactSiteForScope(full, 't2').tabs[1]).toEqual(tabs[1]);
  });

  it('hands an unscoped reader the site untouched', () => {
    expect(redactSiteForScope(full, null)).toBe(full);
  });
});

// A Community visitor (docs/specs/025-community/community.md "Viewing a post's design"): the post names its author
// itself, so the site names nobody and says nothing of where it sits in its owner's library.
describe('redactSiteForCommunity', () => {
  const posted = {
    ...liveDoc,
    ownerName: 'Ada',
    ownerColor: '#f97316',
    folderId: 'f1',
    source: 'mcp',
    tabs: [],
  } as SiteDTO;

  it('names nobody and says nothing of where the site sits or came from', () => {
    const out = redactSiteForCommunity(posted);
    expect(out).toMatchObject({ ownerName: null, ownerColor: null, folderId: null, source: null });
    expect(out.name).toBe('Plan');
  });

  it('never mutates the site it was handed', () => {
    redactSiteForCommunity(posted);
    expect(posted.ownerName).toBe('Ada');
  });
});

// The owner's read carries their Community post's state (the header's Public badge); nobody else's does.
describe('communityState', () => {
  const owned = { ...liveDoc, communityState: 'listed' } as SiteDTO;

  it('reaches the owner and nobody else', () => {
    expect(redactSiteForReader(owned, GUEST_OWNER, null).communityState).toBe('listed');
    expect(redactSiteForReader(owned, 'some-other-guest', null).communityState).toBeNull();
    expect(redactSiteForReader(owned, null, null).communityState).toBeNull();
  });
});
