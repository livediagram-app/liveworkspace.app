// An item's ownerId is a credential, not a label: for a guest owner it IS
// the X-Owner-Id bearer value, and /api/migrate will move that owner's entire
// workspace to whoever presents it. So "who gets to see it" is a security
// rule, and it gets a suite of its own rather than living inside one route's.
import { describe, expect, it } from 'vitest';
import {
  presentationForCommunity,
  redactItemForCommunity,
  redactItemForReader,
  teamsWithGrant,
  redactItemForScope,
  withSpaceTold,
} from './redact-item';

// A guest-owned document: the owner id is the UUID that identifies that
// browser, which is exactly the value that must not travel.
const GUEST_OWNER = '0f5ca4af-9a8a-4a60-be5e-1179e5555880';
type Tab = { id: string; documentId: string; name: string; orderIndex: number; updatedAt: number };
type Doc = {
  id: string;
  ownerId: string;
  teamId: string | null;
  name: string;
  shareCode: string | null;
  communityState?: string | null;
  presentation: string | null;
  tabs: Tab[];
};
const liveDoc: Doc = {
  id: 'd1',
  ownerId: GUEST_OWNER,
  teamId: null,
  name: 'Plan',
  shareCode: 'EDITCODE',
  presentation: null,
  tabs: [],
};

describe('redactItemForReader', () => {
  it('hands the owner their own id back untouched', () => {
    // Same object, not a copy: the owner path is the hot one (every editor
    // load) and there is nothing to rewrite.
    expect(redactItemForReader(liveDoc, GUEST_OWNER, null)).toBe(liveDoc);
  });

  it('blanks it for a share-link visitor', () => {
    const out = redactItemForReader(liveDoc, 'some-other-guest', null);
    expect(out.ownerId).toBe('');
    // Everything else survives — the visitor still needs the document.
    expect(out.id).toBe('d1');
    expect(out.name).toBe('Plan');
  });

  // The primary share code is the document's OLDEST link, of any role. Handing
  // it to a view-link visitor handed them an edit link.
  it('withholds the primary share code from a share-link visitor', () => {
    expect(redactItemForReader(liveDoc, 'some-other-guest', null).shareCode).toBeNull();
    expect(redactItemForReader(liveDoc, null, null).shareCode).toBeNull();
  });

  it('hands the owner their primary share code', () => {
    expect(redactItemForReader(liveDoc, GUEST_OWNER, null).shareCode).toBe('EDITCODE');
  });

  it('blanks it for an unidentified caller', () => {
    expect(redactItemForReader(liveDoc, null, null).ownerId).toBe('');
  });

  it('never mutates the row it was handed', () => {
    redactItemForReader(liveDoc, null, null);
    expect(liveDoc.ownerId).toBe(GUEST_OWNER);
  });

  it('does not let an empty caller match an empty ownerId', () => {
    // Belt and braces on the `caller &&` guard: an already-blank row must not
    // read as "this caller is the owner" for a caller with no identity, which
    // a bare `caller === ownerId` would.
    const blanked: Doc = { ...liveDoc, ownerId: '' };
    expect(redactItemForReader(blanked, '', null).ownerId).toBe('');
    expect(redactItemForReader(blanked, null, null).ownerId).toBe('');
  });

  it('blanks a string that is merely similar', () => {
    expect(redactItemForReader(liveDoc, `${GUEST_OWNER} `, null).ownerId).toBe('');
    expect(redactItemForReader(liveDoc, GUEST_OWNER.toUpperCase(), null).ownerId).toBe('');
  });
});

// docs/specs/013-workspace/tab-scoped-share-links.md. A scoped visitor's copy of the document keeps every
// tab in place, so the bar can draw a "Not shared" pill for it, but nothing about a
// tab outside their scope beyond its id and position.
describe('redactItemForScope', () => {
  const tabs = [
    { id: 't1', documentId: 'd1', name: 'Pricing', orderIndex: 0, updatedAt: 5, folder: 'Money' },
    { id: 't2', documentId: 'd1', name: 'Roadmap', orderIndex: 1, updatedAt: 6 },
  ];
  const full = { ...liveDoc, tabs, presentation: '{"slides":[]}' } as Doc;

  it('marks every tab outside the scope out of scope, keeping only id and position', () => {
    const out = redactItemForScope(full, 't2', 'documentId');
    expect(out.tabs[0]).toEqual({
      id: 't1',
      documentId: 'd1',
      name: '',
      orderIndex: 0,
      updatedAt: 0,
      outOfScope: true,
    });
  });

  it('leaves the scoped tab as it is', () => {
    expect(redactItemForScope(full, 't2', 'documentId').tabs[1]).toEqual(tabs[1]);
  });

  it('drops the slide deck, which spans tabs', () => {
    expect(redactItemForScope(full, 't2', 'documentId').presentation).toBeNull();
  });

  it('hands an unscoped reader the document untouched', () => {
    expect(redactItemForScope(full, null, 'documentId')).toBe(full);
  });
});

// docs/specs/025-community/community.md: a Community visitor's copy names nobody and tells of no other item.
describe('redactItemForCommunity', () => {
  const posted = {
    ownerName: 'Ada',
    ownerColor: 'teal',
    folderId: 'f1',
    source: 'mcp',
    tabs: [
      { id: 't1', name: 'Pricing', connection: { itemId: 'other' } },
      { id: 't2', name: 'Roadmap' },
    ],
  };

  it("drops the owner's name and colour, the folder and the source", () => {
    const out = redactItemForCommunity(posted);
    expect(out).toMatchObject({ ownerName: null, ownerColor: null, folderId: null, source: null });
  });

  it('keeps each tab and its name, without its connection', () => {
    expect(redactItemForCommunity(posted).tabs).toEqual([
      { id: 't1', name: 'Pricing' },
      { id: 't2', name: 'Roadmap' },
    ]);
  });

  it("keeps a deck's slides without the presenter's notes", () => {
    const deck = {
      decks: [
        {
          slides: [
            { id: 's1', tabId: 't1', elementIds: ['e1'], notes: 'mention the layoffs' },
            { id: 's2', tabId: 't1', elementIds: [], noteCards: [{ id: 'c', text: 'layoffs' }] },
          ],
        },
      ],
    };
    const out = redactItemForCommunity({ ...posted, presentation: JSON.stringify(deck) });
    expect(JSON.parse(out.presentation)).toEqual({
      decks: [
        {
          slides: [
            { id: 's1', tabId: 't1', elementIds: ['e1'] },
            { id: 's2', tabId: 't1', elementIds: [] },
          ],
        },
      ],
    });
    // An item with no deck field gains none.
    expect(redactItemForCommunity(posted)).not.toHaveProperty('presentation');
  });

  it('serves a deck it cannot read as none, never as stored', () => {
    expect(presentationForCommunity(null)).toBeNull();
    expect(presentationForCommunity('{not json')).toBeNull();
    expect(presentationForCommunity('[1]')).toBeNull();
    expect(presentationForCommunity('{"notes":"x"}')).toBeNull();
    expect(presentationForCommunity('{"decks":[null,{"x":1},{"slides":[null]}]}')).toBe(
      '{"decks":[null,{"x":1},{"slides":[null]}]}',
    );
  });
});

// own-space.md "Which space is someone's own": on the wire it stays no space to them, its id to everyone else in it, and
// nobody outside is told of it, since the id names a person.
describe('an item’s space, as each reader is told of it', () => {
  const ADA = 'user_ada';
  const SPACE = 'my_user_ada';
  const own = { id: SPACE, own: true as const };
  const GARDEN = { id: 'team_garden' };
  const at = (teamId: string | null, ownerId = ADA): Doc => ({ ...liveDoc, ownerId, teamId });

  it.each([
    ['its owner', ADA, [own, GARDEN], null],
    ['its owner before any claim names it', ADA, [GARDEN], null],
    [
      'a member or an admin of it',
      'user_bea',
      [{ id: 'my_user_bea', own: true as const }, { id: SPACE }],
      SPACE,
    ],
    [
      'whoever it was made for, once they are out of it',
      ADA,
      [{ id: 'space_new', own: true as const }],
      null,
    ],
    ['a stranger', 'user_cy', [{ id: 'my_user_cy', own: true as const }], null],
    ['a guest', 'guest_g', null, null],
    ['a link visitor', null, null, null],
  ])('says to %s', (_who, caller, teams, told) => {
    expect(redactItemForReader(at(SPACE), caller, teams).teamId).toBe(told);
    expect(withSpaceTold(at(SPACE), caller, teams).teamId).toBe(told);
    // The form before it had an id says none to anyone, and a team's is its id to anyone, as ever.
    expect(redactItemForReader(at(null), caller, teams).teamId).toBeNull();
    expect(redactItemForReader(at('team_garden'), caller, teams).teamId).toBe('team_garden');
  });

  it('is none for what somebody else made in the reader’s own space, and for a new own space by its id', () => {
    expect(redactItemForReader(at(SPACE, 'user_bea'), ADA, [own]).teamId).toBeNull();
    const moved = [{ id: 'space_new', own: true as const }];
    expect(redactItemForReader(at('space_new'), ADA, moved).teamId).toBeNull();
    expect(redactItemForReader(at('space_new'), 'user_bea', [{ id: 'space_new' }]).teamId).toBe(
      'space_new',
    );
  });

  it('never names a guest’s to anyone but by leaving it out', () => {
    const item = at('my_guest_g', 'guest_g');
    for (const reader of ['guest_g', 'user_bea', null])
      expect(
        JSON.stringify(redactItemForReader({ ...item, shareCode: null }, reader, null).teamId),
      ).toBe('null');
  });
});

describe('a claim with the grant on the request', () => {
  const SPACE = 'my_user_ada';
  const grant = { team: SPACE, shareCode: null, sub: 'user_bea' };
  const item = { ...liveDoc, ownerId: 'user_ada', teamId: SPACE };
  const told = (
    caller: string | null,
    teams: Parameters<typeof teamsWithGrant>[0],
    on: typeof grant,
  ) => redactItemForReader(item, caller, teamsWithGrant(teams, on as never)).teamId;

  it('names the space to somebody let in since their token was minted', () => {
    const before = [{ id: 'my_user_bea', own: true as const }];
    expect(redactItemForReader(item, 'user_bea', before).teamId).toBeNull();
    expect(told('user_bea', before, grant)).toBe(SPACE);
    expect(told('user_bea', null, grant)).toBe(SPACE);
  });

  it('names none to whoever’s own it is, nor to anybody a share link let in', () => {
    expect(told('user_ada', null, { ...grant, sub: 'user_ada' })).toBeNull();
    for (const who of ['user_cy', 'guest_g', null])
      expect(told(who, null, { ...grant, shareCode: 'CODE2345' as never })).toBeNull();
    expect(told(null, null, { ...grant, sub: 'link:CODE2345' })).toBeNull();
  });

  it('is the claim as it was when the grant adds nothing', () => {
    const teams = [{ id: SPACE }];
    expect(teamsWithGrant(teams, grant)).toBe(teams);
    expect(teamsWithGrant(teams, null)).toBe(teams);
    expect(teamsWithGrant(teams, { ...grant, team: null })).toBe(teams);
  });
});
