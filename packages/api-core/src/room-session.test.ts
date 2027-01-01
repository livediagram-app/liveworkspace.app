import { reactionPersonFor } from '@liveworkspace/api-kit/collab-key';
import { describe, expect, it } from 'vitest';
import { MAX_ITEM_ID_LEN, clamped, createRoomSession } from './room-session';

// What a room pins on a session, and that nothing in it comes from anywhere but the worker's headers. Each product's
// room-session.test.ts runs its own binding (testing/room-session-suite.ts).

const session = createRoomSession<{ id: string }>()({
  head: { owner: 'X-Verified-Owner', team: 'X-Verified-Team' },
  read: (header) => ({ itemId: header('X-Verified-Item') }),
  pin: (v: { itemId: string | null }) => ({ itemId: clamped(v.itemId, MAX_ITEM_ID_LEN) }),
});
const of = (headers: Record<string, string>) =>
  session.verifiedSessionOf(new Request('https://room.test/', { headers }));

describe('the facts an upgrade carries', () => {
  it('are read off the worker’s headers, the product’s own beside them', () => {
    expect(
      of({
        'X-Verified-Role': 'participate',
        'X-Verified-Tab-Scope': 't1',
        'X-Verified-Share-Code': 'CODE',
        'X-Verified-Person': 'tag',
        'X-Verified-Account': '1',
        'X-Verified-Api-Token': 'k1',
        'X-Verified-Grant-Exp': '20',
        'X-Verified-Owner': 'user_ana',
        'X-Verified-Team': 'team1',
        'X-Verified-Item': 'i1',
      }),
    ).toMatchObject({
      verifiedRole: 'participate',
      tabScope: 't1',
      shareCode: 'CODE',
      personTag: 'tag',
      account: true,
      apiToken: 'k1',
      grantExp: 20_000,
      head: { owner: 'user_ana', team: 'team1' },
      itemId: 'i1',
    });
  });

  it('are none for an empty header, a level nobody knows or a lapse that is not one', () => {
    const bare = of({ 'X-Verified-Role': 'owner', 'X-Verified-Tab-Scope': '' });
    expect(bare).toMatchObject({
      verifiedRole: undefined,
      tabScope: null,
      account: false,
      grantExp: null,
      head: { owner: null, team: null },
      itemId: null,
    });
    for (const exp of ['x', '0', '-5', 'Infinity']) {
      expect(of({ 'X-Verified-Grant-Exp': exp }).grantExp).toBeNull();
    }
  });
});

describe('what the room pins', () => {
  const bare = { tabScope: null, shareCode: null, personTag: null, itemId: null };

  it('is every fact cut to its length, with a key of its own for a session that has none', () => {
    const long = 'x'.repeat(500);
    const pinned = session.newSessionAttachment(
      { ...bare, personTag: long, apiToken: long, itemId: long, account: true, grantExp: 5 },
      'p1',
    );
    expect(pinned).toMatchObject({ presenceId: 'p1', presence: null, account: true, grantExp: 5 });
    expect(pinned.personTag).toHaveLength(64);
    expect(pinned.apiToken).toHaveLength(64);
    expect(pinned.itemId).toHaveLength(MAX_ITEM_ID_LEN);
    expect(pinned.collabKey).toMatch(/./);
    expect(pinned).not.toHaveProperty('reactionPerson');
  });

  it('is nothing for what the upgrade did not say', async () => {
    const pinned = session.newSessionAttachment(bare, 'p1');
    expect(pinned).toMatchObject({ personTag: null, account: false, grantExp: null, itemId: null });
    expect(pinned).not.toHaveProperty('apiToken');
    const reactionPerson = await reactionPersonFor('user_ana');
    const known = of({ 'X-Verified-Reaction-Person': reactionPerson });
    const withPerson = session.newSessionAttachment(known, 'p2');
    expect(withPerson.reactionPerson).toBe(known.reactionPerson);
  });

  it('reads back off a socket, and as no session off one the room never admitted', () => {
    const held = session.newSessionAttachment(bare, 'p1');
    const socket = (read: () => unknown) => ({ deserializeAttachment: read }) as WebSocket;
    expect(session.readSessionAttachment(socket(() => held))).toBe(held);
    expect(session.readSessionAttachment(socket(() => undefined))).toBeNull();
    const corrupt = socket(() => {
      throw new Error('corrupt');
    });
    expect(session.readSessionAttachment(corrupt)).toBeNull();
  });
});
