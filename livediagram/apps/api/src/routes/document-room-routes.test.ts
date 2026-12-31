import { describeRoomRoutes } from '@liveworkspace/api-core/testing/room-routes-suite';
// Realtime-room admission: the ticket mint and the WebSocket upgrade, on the index's grants
// (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Grants").
//
// The upgrade is the one place in the worker that hands a Durable Object a TRUST HEADER: the room has no
// identities of its own, so it believes whatever arrives as `X-Verified-Role` (room-session.ts). What makes that
// safe is that this route OVERWRITES every name on every path, so a client's own copy can never survive, and
// that it reaches the room only with a grant the index signed for this document. These tests read the headers the
// stub actually received rather than trusting the route's intent.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The note a token's ticket leaves at liveworkspace (public-api-and-tokens.md "Revoking a token").
const { noteTokenRoom } = vi.hoisted(() => ({ noteTokenRoom: vi.fn(async () => {}) }));
vi.mock('../auth/workbench-session', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../auth/workbench-session')>()),
  noteTokenRoom,
}));
import type { GrantClaims } from '@liveworkspace/index-client';
import type { Env } from '../types';
import { setGrantVerifierForTests } from '../index-service';
import { ITEM_GRANT_HEADER } from '@liveworkspace/index-app';
import { adderKeyFor } from '../adder-key';
import { networkTagFor } from '../vote-integrity';
import { makeTestRouteContext } from './test-route-context';
import { handleDocumentRoomRoutes } from './document-room-routes';
import { personTagFor } from '@liveworkspace/api-kit/person-tag';
import type { WorkbenchContext } from './context';

const NOW = Math.floor(Date.now() / 1000);

// A stand-in for the index's signature: `G.<base64 claims>`. Anything else is forged.
function grantFor(claims: Partial<GrantClaims> & { item: string; sub: string }): string {
  const full: GrantClaims = {
    iss: 'index',
    aud: 'livediagram',
    level: 'edit',
    tab: null,
    team: null,
    iat: NOW,
    exp: NOW + 600,
    jti: 'j',
    ...claims,
  };
  return `G.${btoa(JSON.stringify(full))}`;
}

beforeEach(() => {
  setGrantVerifierForTests(async (token: string) => {
    if (!token.startsWith('G.')) return null;
    const claims = JSON.parse(atob(token.slice(2))) as GrantClaims;
    return claims.exp > Date.now() / 1000 ? claims : null;
  });
});
afterEach(() => setGrantVerifierForTests(null));

// Answers 204, not the 101 the real room sends: node refuses a 1xx Response. REACHING the room is the signal.
const REACHED_ROOM = 204;
// `post`: the canvas's Community post's link, as its room answers it.
// Where the room says the item stands for a grant (its put-away gate, Work Tracker 1323): null, still out.
let putAway: 'archived' | 'trashed' | null = null;
afterEach(() => {
  putAway = null;
});
function roomEnv(post: { code: string; open: boolean } | null = null) {
  const seen: Request[] = [];
  const env = {
    INDEX_KEY: 'test-index-key',
    DOCUMENT_ROOM: {
      idFromName: (name: string) => `id:${name}`,
      get: () => ({
        fetch: async (req: Request) => {
          seen.push(req);
          return new Response(null, { status: REACHED_ROOM });
        },
        community: async () => post,
        takeGrantStanding: async () => putAway,
      }),
    },
  } as unknown as Env;
  return { env, seen };
}

// The upgrade as a hostile non-browser client sends it: every trust header pre-set.
const SPOOFED = {
  Upgrade: 'websocket',
  'X-Verified-Role': 'edit',
  'X-Verified-Tab-Scope': 'tab-evil',
  'X-Verified-Share-Code': 'evil',
  'X-Verified-Person': 'evil',
  'X-Verified-Workbench-Pairing': 'evil',
  'X-Verified-Document': 'evil',
  'X-Verified-Grant-Exp': '99999999999',
  'X-Verified-Grant-Issued': '99999999999999',
  'X-Verified-Owner': '1',
  'X-Verified-Adder': 'forged',
  'X-Verified-Network': 'forged',
  'X-Verified-Item-Owner': 'evil',
  'X-Verified-Item-Team': 'evil',
  'X-Verified-Account': '1',
};

async function upgrade(env: Env, path: string) {
  return handleDocumentRoomRoutes(
    makeTestRouteContext('GET', path, { env, headers: SPOOFED, grant: null }),
  );
}

describeRoomRoutes({
  item: 'document',
  INDEX_GRANT_HEADER: ITEM_GRANT_HEADER,
  setGrantVerifierForTests,
  makeTestRouteContext,
  handleItemRoomRoutes: handleDocumentRoomRoutes,
  noteTokenRoom,
  SPOOFED,
  room: 'DOCUMENT_ROOM',
  workbench: false,
  tokenTickets: false,
  communityPosts: true,
  app: 'livediagram',
});

describe('WebSocket upgrade', () => {
  it("admits an owner's grant as an editor, overwriting every spoofed trust header", async () => {
    const { env, seen } = roomEnv();
    const t = grantFor({ item: 'p1', sub: 'user_a', level: 'edit' });
    const res = await upgrade(env, `/api/documents/p1/ws?t=${encodeURIComponent(t)}`);
    expect(res?.status).toBe(REACHED_ROOM);
    const h = seen[0]!.headers;
    expect(h.get('X-Verified-Role')).toBe('edit');
    expect(h.get('X-Verified-Tab-Scope')).toBe('');
    expect(h.get('X-Verified-Share-Code')).toBe('');
    expect(h.get('X-Verified-Person')).toBe(await personTagFor('p1', 'user_a'));
    // An account's session: it may publish a Google picture and is sent others'.
    expect(h.get('X-Verified-Account')).toBe('1');
    expect(h.get('X-Verified-Workbench-Pairing')).toBe('');
    expect(h.get('X-Verified-Document')).toBe('p1');
    expect(h.get('X-Verified-Grant-Exp')).toBe(String(NOW + 600));
    expect(h.get('X-Verified-Grant-Issued')).toBe(String(NOW * 1000));
  });

  it("takes the share code from the grant's link claim, never ?s=", async () => {
    const { env, seen } = roomEnv();
    const t = grantFor({ item: 'p1', sub: 'guest_g', level: 'participate', link: 'code1' });
    await upgrade(env, `/api/documents/p1/ws?t=${encodeURIComponent(t)}&s=other`);
    const h = seen[0]!.headers;
    expect(h.get('X-Verified-Share-Code')).toBe('code1');
    expect(h.get('X-Verified-Role')).toBe('participate');
  });
});

describe('POST room-ticket', () => {
  it('answers the grant the editor sent as the ticket', async () => {
    const { env } = roomEnv();
    const t = grantFor({ item: 'p1', sub: 'user_a', level: 'edit' });
    const res = await handleDocumentRoomRoutes(
      makeTestRouteContext('POST', '/api/documents/p1/room-ticket', {
        env,
        headers: { [ITEM_GRANT_HEADER]: t },
        grant: null,
      }),
    );
    expect(res?.status).toBe(200);
    expect(await res!.json()).toEqual({ ticket: t });
  });

  it('seals a workbench session ticket to its pairing and cap', async () => {
    const { env, seen } = roomEnv();
    const t = grantFor({ item: 'p1', sub: 'user_a', level: 'edit' });
    const workbench = {
      sessionId: 'ws-1',
      ownerId: 'user_a',
      tokenId: 'tok',
      pairingId: 'wp-1',
      tabId: null,
      origin: 'https://w.example',
      level: 'participate',
      expiresAt: Date.now() + 60_000,
      scope: 'document',
      documentId: 'p1',
    } as unknown as WorkbenchContext;
    const res = await handleDocumentRoomRoutes(
      makeTestRouteContext('POST', '/api/documents/p1/room-ticket', {
        env,
        workbench,
        headers: { [ITEM_GRANT_HEADER]: t },
        grant: null,
      }),
    );
    const { ticket } = await res!.json<{ ticket: string }>();
    expect(ticket.startsWith('rt2~')).toBe(true);
    expect(ticket).not.toContain(t);
    await upgrade(env, `/api/documents/p1/ws?t=${encodeURIComponent(ticket)}`);
    expect(seen[0]!.headers.get('X-Verified-Role')).toBe('participate');
    expect(seen[0]!.headers.get('X-Verified-Workbench-Pairing')).toBe('wp-1');
  });
});

// The headers only this app's room reads: who owns the canvas (the facilitator baton), a Participant's adder key,
// the caller's network (vote integrity) and the canvas's owner and team as the index has them.
describe("WebSocket upgrade: the room's own trust headers", () => {
  it("seats the owner only from a grant whose person is the canvas's owner", async () => {
    const { env, seen } = roomEnv();
    const own = grantFor({ item: 'p1', sub: 'user_a', owner: 'user_a', team: 'team-1' });
    await upgrade(env, `/api/documents/p1/ws?t=${encodeURIComponent(own)}`);
    const h = seen[0]!.headers;
    expect(h.get('X-Verified-Owner')).toBe('1');
    expect(h.get('X-Verified-Item-Owner')).toBe('user_a');
    expect(h.get('X-Verified-Item-Team')).toBe('team-1');
    // A teammate, and a link visitor, are '0', not absent: the room reads `=== '1'`, so the client's '1' is replaced.
    for (const sub of ['user_b', 'link:abc']) {
      const t = grantFor({ item: 'p1', sub, owner: 'user_a' });
      await upgrade(env, `/api/documents/p1/ws?t=${encodeURIComponent(t)}`);
      expect(seen.at(-1)!.headers.get('X-Verified-Owner'), sub).toBe('0');
    }
  });

  it("stamps a Participant's adder key, and nobody else's", async () => {
    const { env, seen } = roomEnv();
    const participant = grantFor({ item: 'p1', sub: 'guest_g', level: 'participate' });
    await upgrade(env, `/api/documents/p1/ws?t=${encodeURIComponent(participant)}`);
    expect(seen[0]!.headers.get('X-Verified-Adder')).toBe(await adderKeyFor('p1', 'guest_g'));
    const editor = grantFor({ item: 'p1', sub: 'guest_g', level: 'edit' });
    const visitor = grantFor({ item: 'p1', sub: 'link:abc', level: 'participate' });
    for (const t of [editor, visitor]) {
      await upgrade(env, `/api/documents/p1/ws?t=${encodeURIComponent(t)}`);
      expect(seen.at(-1)!.headers.get('X-Verified-Adder')).toBe('');
    }
  });

  // docs/specs/012-collaboration/vote-integrity.md: what caps one network's poll answers, derived from the edge's
  // client address on every upgrade, so a client can never choose its own.
  it('stamps X-Verified-Network from the caller address, over anything the client sent', async () => {
    const t = grantFor({ item: 'p1', sub: 'link:abc', level: 'view' });
    const network = async (ip: string) => {
      const { env, seen } = roomEnv();
      await handleDocumentRoomRoutes(
        makeTestRouteContext('GET', `/api/documents/p1/ws?t=${encodeURIComponent(t)}`, {
          env,
          headers: { ...SPOOFED, 'CF-Connecting-IP': ip },
          grant: null,
        }),
      );
      return seen[0]!.headers.get('X-Verified-Network');
    };
    const a = await network('203.0.113.7');
    expect(a).toBe(await networkTagFor('p1', '203.0.113.7'));
    // One IPv6 /64 is one network.
    expect(await network('2001:db8:0:1::5')).toBe(await network('2001:db8:0:1:ffff::9'));
  });
});

// docs/specs/025-community/community.md: a Community visitor never joins the author's room.
describe('a Community post link', () => {
  it('mints no ticket for it, and answers a Participant their adder key', async () => {
    const { env } = roomEnv({ code: 'POSTLINK', open: true });
    const post = await handleDocumentRoomRoutes(
      makeTestRouteContext('POST', '/api/documents/p1/room-ticket', {
        env,
        headers: {
          [ITEM_GRANT_HEADER]: grantFor({ item: 'p1', sub: 'link:POSTLINK', level: 'view' }),
          'X-Share-Code': 'POSTLINK',
        },
        grant: null,
      }),
    );
    expect(post?.status).toBe(403);
    expect(await post!.json()).toEqual({ error: 'community_link' });

    const t = grantFor({ item: 'p1', sub: 'guest_g', level: 'participate' });
    const minted = await handleDocumentRoomRoutes(
      makeTestRouteContext('POST', '/api/documents/p1/room-ticket', {
        env,
        headers: { [ITEM_GRANT_HEADER]: t },
        grant: null,
      }),
    );
    expect(await minted!.json()).toEqual({
      ticket: t,
      adderKey: await adderKeyFor('p1', 'guest_g'),
    });
  });
});

// docs/specs/015-api/mcp-server.md "Live updates": the MCP view's ticket, minted for the token's owner with
// `?cap=view`. Whatever the owner's own level, it admits at view, seats no owner and adds no key; it is the owner's
// access at the mint, so a revoked grant mints none; and a lapsed one is refused at the door.
describe('a view-only ticket (the MCP view)', () => {
  const mint = (env: Env, grant: string | null, query = '?cap=view') =>
    handleDocumentRoomRoutes(
      makeTestRouteContext('POST', `/api/documents/p1/room-ticket${query}`, {
        env,
        headers: grant ? { [ITEM_GRANT_HEADER]: grant } : {},
        grant: null,
      }),
    );

  for (const level of ['edit', 'participate', 'view'] as const) {
    it(`admits a ${level}-level token's owner at view only, never seated as the owner`, async () => {
      const { env, seen } = roomEnv();
      const grant = grantFor({ item: 'p1', sub: 'user_a', owner: 'user_a', level });
      const res = await mint(env, grant);
      expect(res?.status).toBe(200);
      const answer = await res!.json<{
        ticket: string;
        expiresAt: number;
        adderKey?: string;
        level: string;
      }>();
      expect(answer.ticket.startsWith('rt2~')).toBe(true);
      // The caller's own level, which the view offers edits by; the ticket still admits at view.
      expect(answer.level).toBe(level);
      expect(answer.ticket).not.toContain(grant);
      expect(answer.expiresAt).toBe((NOW + 600) * 1000);
      expect(answer.adderKey).toBeUndefined();
      await upgrade(env, `/api/documents/p1/ws?t=${encodeURIComponent(answer.ticket)}`);
      const h = seen[0]!.headers;
      expect(h.get('X-Verified-Role')).toBe('view');
      expect(h.get('X-Verified-Owner')).toBe('0');
      expect(h.get('X-Verified-Workbench-Pairing')).toBe('');
      expect(h.get('X-Verified-Adder')).toBe('');
      expect(h.get('X-Verified-Person')).toBe(await personTagFor('p1', 'user_a'));
    });
  }

  // public-api-and-tokens.md "Revoking a token": the token that minted the ticket rides in it, sealed, so the room
  // can close its sockets when it is revoked; liveworkspace notes the room until the ticket lapses.
  it('seals the minting token into its ticket, and the room hears it as a view', async () => {
    noteTokenRoom.mockClear();
    const { env, seen } = roomEnv();
    const pending: Promise<unknown>[] = [];
    const grant = grantFor({ item: 'p1', sub: 'user_a', owner: 'user_a' });
    const res = await handleDocumentRoomRoutes(
      makeTestRouteContext('POST', '/api/documents/p1/room-ticket?cap=view', {
        env,
        owner: 'user_a',
        token: { id: 'tok-1' },
        headers: { [ITEM_GRANT_HEADER]: grant },
        grant: null,
        waitUntil: (p) => void pending.push(p),
      }),
    );
    const { ticket } = await res!.json<{ ticket: string }>();
    expect(ticket).not.toContain('tok-1');
    await Promise.all(pending);
    expect(noteTokenRoom).toHaveBeenCalledWith(env, {
      ownerId: 'user_a',
      tokenId: 'tok-1',
      itemId: 'p1',
      until: (NOW + 600) * 1000,
    });
    await upgrade(env, `/api/documents/p1/ws?t=${encodeURIComponent(ticket)}`);
    expect(seen[0]!.headers.get('X-Verified-Api-Token')).toBe('tok-1');
    expect(seen[0]!.headers.get('X-Verified-View-Only')).toBe('1');
  });

  // mcp-server.md "Edits in the view": a read-only token's level reads view whatever its person may do, so the view
  // draws no edit control; its writes are refused at the choke point anyway.
  it('answers a read-only token’s level as view, over an edit grant', async () => {
    const { env } = roomEnv();
    const grant = grantFor({ item: 'p1', sub: 'user_a', owner: 'user_a', level: 'edit' });
    const ask = (readOnly: boolean) =>
      handleDocumentRoomRoutes(
        makeTestRouteContext('POST', '/api/documents/p1/room-ticket?cap=view', {
          env,
          owner: 'user_a',
          token: { id: 'tok-1', readOnly, name: 'Claude' },
          headers: { [ITEM_GRANT_HEADER]: grant },
          grant: null,
          waitUntil: () => {},
        }),
      );
    expect((await (await ask(true))!.json<{ level: string }>()).level).toBe('view');
    expect((await (await ask(false))!.json<{ level: string }>()).level).toBe('edit');
  });

  it('says no level on a ticket without the cap', async () => {
    const { env } = roomEnv();
    const res = await mint(env, grantFor({ item: 'p1', sub: 'user_a' }), '');
    expect(await res!.json()).not.toHaveProperty('level');
  });

  it("stamps no token and no view on a person's own ticket, over a spoofed header", async () => {
    noteTokenRoom.mockClear();
    const { env, seen } = roomEnv();
    const grant = grantFor({ item: 'p1', sub: 'user_a', owner: 'user_a' });
    const res = await mint(env, grant, '');
    const { ticket } = await res!.json<{ ticket: string }>();
    const spoofed = handleDocumentRoomRoutes(
      makeTestRouteContext('GET', `/api/documents/p1/ws?t=${encodeURIComponent(ticket)}`, {
        env,
        headers: { ...SPOOFED, 'X-Verified-Api-Token': 'evil', 'X-Verified-View-Only': '1' },
        grant: null,
      }),
    );
    await spoofed;
    expect(seen[0]!.headers.get('X-Verified-Api-Token')).toBe('');
    expect(seen[0]!.headers.get('X-Verified-View-Only')).toBe('0');
    expect(noteTokenRoom).not.toHaveBeenCalled();
  });
});
