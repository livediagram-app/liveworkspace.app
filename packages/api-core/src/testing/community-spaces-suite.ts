// Tests only: who may publish an app's files to the Community, edit a listing and remove a post, run through each app's
// own api with the real Community service behind it (liveworkspace/docs/specs/007-community/community.md "Who may
// publish, edit and remove"). `communitySpaces` is the index's side of it over the app's test tables, answering as the
// index does from what a test says accounts would: who has joined a space, who runs it, and its organisation's switch.

import { myWorkId } from '@liveworkspace/api-schema/my-work';
import type { CommunityOwnPostResponse } from '@liveworkspace/community';
import {
  IndexError,
  type CommunityStanding,
  type CommunityStateAnswer,
  type CommunityStateAsk,
} from '@liveworkspace/index-client';
import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';

type Space = {
  joined: string[];
  admins?: string[];
  organisation?: string;
  off?: boolean;
};

const TEAM = 'team-1';

/** The index's community answers over an app's test database: `table` its items (`owner_id`, `team_id`), `linkColumn`
 *  `test_share_links`' item column, `away` and `password` what the test put away or behind a password. */
export function communitySpaces(at: {
  sql: () => DatabaseSync;
  table: string;
  linkColumn: string;
  away: Set<string>;
  password: ReadonlySet<string>;
}) {
  const spaces: Record<string, Space> = {};
  // Accounts out of reach.
  let down = false;
  // The posts' links the app told the index somebody removed the post of, and who: what the audit log names.
  const removals: { code: string; by: string }[] = [];
  const itemOf = (id: string) =>
    at.sql().prepare(`SELECT owner_id, team_id FROM ${at.table} WHERE id = ?`).get(id) as
      { owner_id: string; team_id: string | null } | undefined;
  const statesOf = async (asks: readonly CommunityStateAsk[]): Promise<CommunityStateAnswer[]> =>
    asks.flatMap((ask): CommunityStateAnswer[] => {
      const item = itemOf(ask.id);
      if (!item) return [{ id: ask.id, state: 'gone' }];
      const linked = at
        .sql()
        .prepare(`SELECT 1 FROM test_share_links WHERE code = ? AND ${at.linkColumn} = ?`)
        .get(ask.code, ask.id);
      const away = at.away.has(ask.id) || !linked;
      const locked = at.password.has(ask.id);
      if (!ask.spaces) {
        if (away || item.owner_id !== ask.owner) return [{ id: ask.id, state: 'away' }];
        return [{ id: ask.id, state: item.team_id || locked ? 'closed' : 'public' }];
      }
      const space = item.team_id ? spaces[item.team_id] : undefined;
      if (item.team_id && !away && (down || !space)) return [];
      return [
        {
          id: ask.id,
          state: away ? 'away' : locked ? 'closed' : 'public',
          spaces: true,
          organisation: space?.organisation ?? null,
          ...(space?.off ? { off: true as const } : {}),
        },
      ];
    });
  return {
    spaces,
    removals,
    accountsDown: (is: boolean) => (down = is),
    /** Out of the Trash, as the index restores: a post's link goes in the same batch (community-links.ts). */
    restore: (id: string, code: string) => {
      at.away.delete(id);
      at.sql().prepare('DELETE FROM test_share_links WHERE code = ?').run(code);
    },
    /** The index as the app itself reaches it, with its key. */
    appClient: {
      communityStates: (asks: readonly CommunityStateAsk[]) => statesOf(asks),
      communityPostRemoved: async (code: string, by: string) => {
        if (down) throw new IndexError(503, 'storage_unavailable');
        removals.push({ code, by });
        at.sql().prepare('DELETE FROM test_share_links WHERE code = ?').run(code);
        return true;
      },
    },
    reset: () => {
      removals.length = 0;
      for (const id of Object.keys(spaces)) delete spaces[id];
      down = false;
    },
    standing: async (id: string, person: string | null): Promise<CommunityStanding> => {
      const item = itemOf(id);
      if (!item || !person) throw new IndexError(404, 'not_found');
      const own = item.team_id === null && item.owner_id === person;
      const spaceId = item.team_id ?? myWorkId(item.owner_id);
      const space: Space | undefined = own
        ? { joined: [person], admins: [person] }
        : spaces[spaceId];
      if (!own && (down || !space)) throw new IndexError(503, 'accounts_unavailable');
      return {
        joined: space!.joined.includes(person),
        admin: space!.admins?.includes(person) ?? false,
        space: own ? 'mine' : item.team_id ? 'team' : 'my_work',
        spaceName: own ? null : spaceId,
        organisation: space!.organisation ?? null,
        organisationName: space!.organisation ?? null,
        publishing: !space!.off,
        putAway: at.away.has(id),
      };
    },
  };
}

export type CommunitySpaces = ReturnType<typeof communitySpaces>;

type Who = {
  id: string;
  // Their token's teams; an account unless said otherwise (a guest, an API token).
  teams?: string[];
  account?: boolean;
  // The share link they came by.
  code?: string;
};

/** One app's item and its own ways to it, for the suite. */
export type CommunitySpacesApp = {
  noun: string;
  // The item's owner, whose account the app's profiles know.
  owner: string;
  itemId: string;
  spaces: CommunitySpaces;
  away: Set<string>;
  // The app's own database and the service's.
  sql: () => DatabaseSync;
  service: () => DatabaseSync;
  table: string;
  input: Record<string, unknown>;
  // The item's Community route, through the app's api.
  ask: (method: 'GET' | 'PUT' | 'DELETE', who: Who, body?: unknown) => Promise<Response>;
  // My Shares' Remove (`DELETE /api/community/mine/<post>`), through the app's api, with whatever else a browser sends.
  removeMine: (
    who: Who,
    postId: string,
    sent?: { query?: string; headers?: Record<string, string> },
  ) => Promise<Response>;
  // The room's own check of where its post stands.
  check: () => Promise<unknown>;
  // What anyone sees: the ids in the app's gallery, and the status of opening a post's link.
  gallery: () => Promise<string[]>;
  open: (code: string) => Promise<number>;
};

export function communitySpacesSuite(app: CommunitySpacesApp): void {
  const { noun, owner, spaces } = app;
  const bea: Who = { id: 'user_bea', teams: [TEAM, myWorkId(owner)] };
  const admin: Who = { id: 'user_admin', teams: [TEAM] };
  const place = (teamId: string | null, ownerId = owner) =>
    app
      .sql()
      .prepare(`UPDATE ${app.table} SET team_id = ?, owner_id = ? WHERE id = ?`)
      .run(teamId, ownerId, app.itemId);
  const refusal = async (res: Response) => [
    res.status,
    ((await res.json().catch(() => null)) as { error?: string } | null)?.error,
  ];
  const publish = async (who: Who) => {
    const res = await app.ask('PUT', who, app.input);
    expect(res.status).toBe(201);
    return (await res.json<{ post: { id: string; shareCode: string } }>()).post;
  };
  const read = async (who: Who) => (await app.ask('GET', who)).json<CommunityOwnPostResponse>();
  const publishers = () =>
    (app.service().prepare('SELECT owner FROM posts').all() as { owner: string }[]).map(
      (r) => r.owner,
    );

  describe(`publishing a ${noun} from a shared space`, () => {
    beforeEach(() => {
      spaces.reset();
      spaces.spaces[TEAM] = {
        joined: [owner, bea.id, admin.id],
        admins: [admin.id],
        organisation: 'org',
      };
      spaces.spaces[myWorkId(owner)] = { joined: [owner, bea.id], admins: [owner] };
      place(TEAM);
    });

    it('is any joined member’s of its team, in their own name, and its link opens', async () => {
      const post = await publish(bea);
      expect(publishers()).toEqual([bea.id]);
      expect(await app.gallery()).toEqual([post.id]);
      expect(await app.open(post.shareCode)).toBe(200);
      await app.check();
      expect(await app.gallery()).toEqual([post.id]);
      expect(await app.open(post.shareCode)).toBe(200);
    });

    it('is a member’s of its owner’s shared My Work', async () => {
      place(null);
      expect(await read(bea)).toMatchObject({ can: { publish: true }, space: { kind: 'my_work' } });
      const post = await publish(bea);
      expect(publishers()).toEqual([bea.id]);
      expect(await app.open(post.shareCode)).toBe(200);
      // The My Work's owner runs it: theirs to remove, never to edit.
      expect(await read({ id: owner })).toMatchObject({
        mine: false,
        can: { edit: false, remove: true },
      });
      expect((await app.ask('DELETE', { id: owner })).status).toBe(204);
      expect(await app.open(post.shareCode)).toBe(404);
    });

    it('refuses someone outside, a link’s visitor, a pending invite, a guest and a token', async () => {
      app
        .sql()
        .prepare(
          `INSERT INTO test_share_links (code, ${linkColumnOf(app)}, role, created_at) VALUES ('EDITLINK', ?, 'edit', 1)`,
        )
        .run(app.itemId);
      const outside = { id: 'user_out' };
      const visitor = { id: 'user_visitor', code: 'EDITLINK' };
      const guest = { id: 'guest_1', account: false };
      for (const who of [outside, visitor, guest, { ...guest, code: 'EDITLINK' }])
        for (const method of ['GET', 'PUT', 'DELETE'] as const)
          expect((await app.ask(method, who, app.input)).status).toBe(404);
      // Invited but not joined, or removed since their token was made: accounts' word, not the token's.
      const invited = { id: 'user_invited', teams: [TEAM] };
      expect(await refusal(await app.ask('PUT', invited, app.input))).toEqual([
        403,
        'not_in_space',
      ]);
      // An API token of a member's: read, never published by.
      expect((await app.ask('PUT', { ...bea, account: false }, app.input)).status).toBe(401);
      expect(publishers()).toEqual([]);
      expect(await app.gallery()).toEqual([]);
    });

    it('is refused while accounts can’t answer', async () => {
      spaces.accountsDown(true);
      expect(await refusal(await app.ask('PUT', bea, app.input))).toEqual([
        503,
        'index_unavailable',
      ]);
      expect(publishers()).toEqual([]);
    });

    it('is refused while the organisation has it off, and a post there stops opening until it is on again', async () => {
      const post = await publish(bea);
      spaces.spaces[TEAM]!.off = true;
      expect(await refusal(await app.ask('PUT', bea, app.input))).toEqual([
        409,
        'organisation_off',
      ]);
      expect(await read(bea)).toMatchObject({
        refusal: 'organisation_off',
        can: { publish: false, edit: false, remove: true },
        space: { organisation: 'org' },
      });
      await app.check();
      expect(await app.open(post.shareCode)).toBe(404);
      spaces.spaces[TEAM]!.off = false;
      await app.check();
      expect(await app.gallery()).toEqual([post.id]);
      expect(await app.open(post.shareCode)).toBe(200);
    });

    it('leaves the post its publisher’s to edit, and theirs or an admin’s to remove', async () => {
      const post = await publish(bea);
      expect(await read({ id: owner, teams: [TEAM] })).toMatchObject({
        post: { id: post.id },
        mine: false,
        can: { publish: false, edit: false, remove: false },
      });
      for (const who of [{ id: owner, teams: [TEAM] }, admin])
        expect(await refusal(await app.ask('PUT', who, app.input))).toEqual([
          409,
          'already_published',
        ]);
      expect(await refusal(await app.ask('DELETE', { id: owner, teams: [TEAM] }))).toEqual([
        403,
        'not_yours',
      ]);
      expect((await app.ask('PUT', bea, { ...app.input, title: 'A better title' })).status).toBe(
        200,
      );
      expect((await app.ask('DELETE', admin)).status).toBe(204);
      expect(await app.gallery()).toEqual([]);
      expect(await app.open(post.shareCode)).toBe(404);
    });

    it('refuses an API token’s removal as it refuses its publishing, a member’s own or an admin’s', async () => {
      const post = await publish(bea);
      for (const who of [bea, admin])
        expect(await refusal(await app.ask('DELETE', { ...who, account: false }))).toEqual(
          await refusal(await app.ask('PUT', { ...who, account: false }, app.input)),
        );
      expect((await app.ask('DELETE', { ...bea, account: false })).status).toBe(401);
      expect((await app.removeMine({ ...bea, account: false }, post.id)).status).toBe(401);
      expect(await app.gallery()).toEqual([post.id]);
      expect(await app.open(post.shareCode)).toBe(200);
      // Signed in, it is theirs as ever.
      expect((await app.ask('DELETE', bea)).status).toBe(204);
      // The same for a person's own post in their own My Work.
      place(null);
      const own = await publish({ id: owner });
      expect((await app.ask('DELETE', { id: owner, account: false })).status).toBe(401);
      expect(await app.gallery()).toEqual([own.id]);
      expect((await app.ask('DELETE', { id: owner })).status).toBe(204);
      expect(await app.gallery()).toEqual([]);
    });

    it('removed from My Shares by somebody who left is removed in their name, whatever their browser says', async () => {
      const post = await publish(bea);
      spaces.spaces[TEAM]!.joined = [owner, admin.id];
      const left = { id: bea.id };
      const sent = {
        query: `?by=${admin.id}&owner=${admin.id}`,
        headers: { 'X-Index-Person': admin.id },
      };
      expect((await app.removeMine(admin, post.id)).status).toBe(404);
      expect(spaces.removals).toEqual([]);
      expect((await app.removeMine(left, post.id, sent)).status).toBe(204);
      expect(spaces.removals).toEqual([{ code: post.shareCode, by: bea.id }]);
      expect(await app.gallery()).toEqual([]);
      expect(await app.open(post.shareCode)).toBe(404);
      // The room finds it gone and says nothing more.
      await app.check();
      expect(spaces.removals).toHaveLength(1);
      expect(await read(admin)).toMatchObject({ post: null, can: { publish: true } });
    });

    it('removed from My Shares goes even when the index can’t be told, and its link after it', async () => {
      const post = await publish(bea);
      spaces.accountsDown(true);
      expect((await app.removeMine(bea, post.id)).status).toBe(204);
      expect(await app.gallery()).toEqual([]);
      spaces.accountsDown(false);
      await app.check();
      expect(await app.open(post.shareCode)).toBe(404);
    });

    it('put away and brought back before anything heard: no post, its old link shut, and published again as a new one', async () => {
      const old = await publish(bea);
      app.away.add(app.itemId);
      spaces.restore(app.itemId, old.shareCode);
      expect(await app.open(old.shareCode)).toBe(404);
      expect(await read(bea)).toMatchObject({ post: null, can: { publish: true } });
      const post = await publish(bea);
      expect(post.id).not.toBe(old.id);
      expect(post.shareCode).not.toBe(old.shareCode);
      await app.check();
      expect(await app.gallery()).toEqual([post.id]);
      expect(await app.open(post.shareCode)).toBe(200);
      expect(await app.open(old.shareCode)).toBe(404);
    });

    it('put away and brought back, the post leaves by the room’s own check', async () => {
      const old = await publish(bea);
      app.away.add(app.itemId);
      spaces.restore(app.itemId, old.shareCode);
      await app.check();
      expect(await app.gallery()).toEqual([]);
      expect(await app.open(old.shareCode)).toBe(404);
    });

    it('keeps the post when its publisher leaves the space, or its owner’s account closes', async () => {
      const post = await publish(bea);
      spaces.spaces[TEAM]!.joined = [owner, admin.id];
      place(TEAM, 'deleted');
      await app.check();
      expect(await app.gallery()).toEqual([post.id]);
      expect(await app.open(post.shareCode)).toBe(200);
      expect((await app.ask('PUT', bea, app.input)).status).toBe(403);
      expect(await read(admin)).toMatchObject({ can: { edit: false, remove: true } });
      expect((await app.ask('DELETE', admin)).status).toBe(204);
    });

    it('takes the post down when the file is put away, and never lists one that is', async () => {
      await publish(bea);
      app.away.add(app.itemId);
      await app.check();
      expect(await app.gallery()).toEqual([]);
      expect(await refusal(await app.ask('PUT', bea, app.input))).toEqual([409, 'put_away']);
      app.away.delete(app.itemId);
      await app.check();
      expect(await app.gallery()).toEqual([]);
    });
  });

  describe(`moving a published ${noun}`, () => {
    beforeEach(() => {
      spaces.reset();
      spaces.spaces[TEAM] = { joined: [owner], organisation: 'org' };
      place(null);
    });

    it('from My Work into a team, and on, keeps its post, unless publishing is off there', async () => {
      const post = await publish({ id: owner });
      // Whoever moves it: a file moved by somebody else is theirs in the team.
      for (const [team, ownerId] of [
        [TEAM, owner],
        [TEAM, 'user_mover'],
        [null, 'user_mover'],
      ] as const) {
        place(team, ownerId);
        await app.check();
        expect(await app.gallery()).toEqual([post.id]);
        expect(await app.open(post.shareCode)).toBe(200);
      }
      spaces.spaces[TEAM]!.off = true;
      place(TEAM);
      await app.check();
      expect(await app.open(post.shareCode)).toBe(404);
      place(null);
      await app.check();
      expect(await app.open(post.shareCode)).toBe(200);
    });

    it('into a team before the spaces’ rule leaves its post closed, until it is published again', async () => {
      const post = await publish({ id: owner });
      // As an app and a service from before the rule left it.
      place(TEAM);
      app.service().exec("UPDATE posts SET space_rule = 0, document_state = 'closed'");
      app.sql().exec("UPDATE community_post SET sent_state = 'closed'");
      const mover = { id: owner, teams: [TEAM] };
      await app.check();
      expect(await app.gallery()).toEqual([]);
      expect(await app.open(post.shareCode)).toBe(404);
      expect(await read(mover)).toMatchObject({ post: null, can: { publish: true } });
      expect((await app.ask('PUT', mover, app.input)).status).toBe(200);
      expect(await app.gallery()).toEqual([post.id]);
      expect(await app.open(post.shareCode)).toBe(200);
    });
  });
}

const linkColumnOf = (app: CommunitySpacesApp): string =>
  (
    app.sql().prepare("SELECT name FROM pragma_table_info('test_share_links')").all() as {
      name: string;
    }[]
  ).find((c) => c.name.endsWith('_id') && c.name !== 'tab_id')!.name;
