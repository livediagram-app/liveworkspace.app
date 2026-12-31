import type { GalleryTeamClaim, MediaClient, MediaImage } from '@liveworkspace/media';
import { describe, expect, it, vi } from 'vitest';
import {
  galleryDeleteAnswer,
  galleryListAnswer,
  galleryUsageAnswer,
  type GalleryCaller,
} from './image-gallery';

// Every app's Image Gallery door (liveworkspace/docs/specs/006-media/media.md "Team galleries", "Usage"; Work Tracker
// 1612): the list, the usage and the delete, by role, over a stand-in media service.

const image = (id: string): MediaImage => ({
  id,
  contentType: 'image/png',
  byteSize: 4,
  width: 2,
  height: 2,
  createdAt: 1,
  app: 'liveplanner.app',
});

type Failure = { ok: false; status: number; body: { error: string } };
const fail = (status: number): Failure => ({ ok: false, status, body: { error: 'nope' } });

function service(
  galleries: Record<string, MediaImage[]>,
  {
    usage = { usage: {} },
    usageFails = false,
    removeFails = null,
    listFails = null,
  }: {
    usage?: {
      usage: Record<string, { app: string; document: string }[]>;
      library?: string[];
      space?: true;
    };
    usageFails?: boolean;
    removeFails?: number | null;
    listFails?: number | null;
  } = {},
) {
  const removed: [string, string][] = [];
  const media = {
    list: vi.fn(async (owner: string) =>
      listFails
        ? fail(listFails)
        : {
            ok: true as const,
            value: {
              images: galleries[owner] ?? [],
              ...(owner === 'pro' ? { storage: { used: 1, limit: 2 } } : {}),
            },
          },
    ),
    usage: vi.fn(async () => (usageFails ? fail(503) : { ok: true as const, value: usage })),
    remove: vi.fn(async (owner: string, id: string) => {
      if (removeFails) return fail(removeFails);
      removed.push([owner, id]);
      return { ok: true as const, value: { ok: true } };
    }),
  };
  return { media: media as unknown as MediaClient, removed, calls: media };
}

const ADMIN: GalleryTeamClaim[] = [{ id: 't1', name: 'Design', role: 'admin' }];
const MEMBER: GalleryTeamClaim[] = [{ id: 't1', name: 'Design', role: 'member' }];
const OUTSIDER: GalleryTeamClaim[] = [{ id: 't2', name: 'Ops', role: 'admin' }];

const caller = (
  team: string | null = null,
  teams: GalleryTeamClaim[] = [],
  person = 'ada',
): GalleryCaller & { asked: string[] } => {
  const asked: string[] = [];
  return {
    person,
    own: person,
    team,
    teams: async (need) => {
      asked.push(need);
      return teams;
    },
    asked,
  };
};

describe('galleryListAnswer', () => {
  it("lists the caller's own pictures, without the app they came from, and the storage with Pro on", async () => {
    const { media } = service({ ada: [image('a1')], pro: [image('p1')] });
    const own = caller();
    const answer = await galleryListAnswer({ media, caller: own });
    expect(answer).toEqual({
      status: 200,
      body: { images: [expect.objectContaining({ id: 'a1' })] },
    });
    expect(JSON.stringify(answer)).not.toContain('"app"');
    // Their own gallery asks nothing of their teams.
    expect(own.asked).toEqual([]);
    const pro = await galleryListAnswer({ media, caller: { ...caller(), own: 'pro' } });
    expect(pro).toMatchObject({ body: { storage: { used: 1, limit: 2 } } });
  });

  it('names the own space its own gallery is, never on a team’s, reading nothing for it', async () => {
    const { media } = service({ ada: [], 'team:t1': [] });
    const own = { id: 'my_user_ada', name: 'Ada’s Space' };
    const ada = { ...caller(), space: own };
    expect(await galleryListAnswer({ media, caller: ada })).toMatchObject({ body: { own } });
    expect(ada.asked).toEqual([]);
    const team = await galleryListAnswer({ media, caller: { ...caller('t1', ADMIN), space: own } });
    expect(team).not.toHaveProperty('body.own');
    const before = await galleryListAnswer({ media, caller: { ...caller(), space: null } });
    expect(before).not.toHaveProperty('body.own');
  });

  it("lists a team's for an admin and a member, saying which may delete; 404 for anyone else", async () => {
    const { media } = service({ 'team:t1': [image('t1a')] });
    const heard: [string, string][] = [];
    const admin = await galleryListAnswer({
      media,
      caller: caller('t1', ADMIN),
      onListed: (id, owner) => heard.push([id, owner]),
    });
    expect(admin).toMatchObject({
      status: 200,
      body: { images: [{ id: 't1a' }], space: { id: 't1', name: 'Design', admin: true } },
    });
    expect(heard).toEqual([['t1a', 'team:t1']]);
    const member = await galleryListAnswer({ media, caller: caller('t1', MEMBER) });
    expect(member).toMatchObject({ body: { space: { admin: false } } });
    expect(await galleryListAnswer({ media, caller: caller('t1', OUTSIDER) })).toEqual({
      notFound: true,
    });
  });

  it("adds a picker item's team's pictures for a member, never on a team's own gallery", async () => {
    const { media } = service({ ada: [], 'team:t1': [image('t1a')] });
    const heard: string[] = [];
    const pickerItem = async () => ({ level: 'edit' as const, team: 't1' });
    const answer = await galleryListAnswer({
      media,
      caller: caller(null, MEMBER),
      pickerItem,
      onListed: (id) => heard.push(id),
    });
    expect(answer).toMatchObject({
      body: { images: [], team: { id: 't1', name: 'Design', images: [{ id: 't1a' }] } },
    });
    expect(heard).toEqual(['t1a']);
    const onTeam = await galleryListAnswer({ media, caller: caller('t1', MEMBER), pickerItem });
    expect(onTeam).not.toHaveProperty('body.team');
  });

  it("drops a picker team the service can't list", async () => {
    const { media, calls } = service({});
    calls.list
      .mockResolvedValueOnce({ ok: true as const, value: { images: [] } })
      .mockResolvedValueOnce(fail(404));
    const answer = await galleryListAnswer({
      media,
      caller: caller(null, MEMBER),
      pickerItem: async () => ({ level: 'view', team: 't1' }),
    });
    expect(answer).toEqual({ status: 200, body: { images: [] } });
  });

  it("answers the service's own failure as unavailable, and passes any other refusal on", async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const status of [401, 500, 503]) {
      expect(
        await galleryListAnswer({
          media: service({}, { listFails: status }).media,
          caller: caller(),
        }),
      ).toEqual({ unavailable: true });
    }
    expect(
      await galleryListAnswer({ media: service({}, { listFails: 400 }).media, caller: caller() }),
    ).toEqual({ status: 400, body: { error: 'nope' } });
    spy.mockRestore();
  });
});

describe('galleryUsageAnswer', () => {
  const usage = {
    usage: {
      a1: [
        { app: 'liveplanner.app', document: 'plan-1' },
        { app: 'liveplanner.app', document: 'plan-2' },
      ],
    },
    library: ['a2'],
  };
  const items = [
    { id: 'plan-1', app: 'liveplanner', title: 'Roadmap', ownerId: 'ada', trashedAt: null },
    { id: 'plan-2', app: 'liveplanner', title: "Bob's", ownerId: 'bob', trashedAt: null },
  ];

  it("names the caller's own items in one batched lookup, never one read per item", async () => {
    const { media } = service({}, { usage });
    const lookup = vi.fn(async () => items);
    const answer = await galleryUsageAnswer({ media, caller: caller(), index: () => lookup });
    expect(answer).toEqual({
      status: 200,
      body: {
        usage: { a1: [{ id: 'plan-1', name: 'Roadmap', app: 'liveplanner' }] },
        unchecked: [],
        library: ['a2'],
      },
    });
    expect(lookup).toHaveBeenCalledTimes(1);
    expect(lookup).toHaveBeenCalledWith(['plan-1', 'plan-2']);
  });

  it("keeps every item the index shows in a team's gallery; 404 outside the team", async () => {
    const { media, calls } = service({}, { usage });
    const answer = await galleryUsageAnswer({
      media,
      caller: caller('t1', MEMBER),
      index: () => async () => items,
    });
    expect(calls.usage).toHaveBeenCalledWith('team:t1', 'ada');
    expect(answer).toMatchObject({ body: { usage: { a1: [{ id: 'plan-2' }, { id: 'plan-1' }] } } });
    expect(
      await galleryUsageAnswer({
        media,
        caller: caller('t1', OUTSIDER),
        index: () => async () => items,
      }),
    ).toEqual({ notFound: true });
  });

  it('answers unknown when the service or the index cannot be read', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const unknown = { status: 200, body: { usage: {}, unchecked: [], library: [], unknown: true } };
    expect(
      await galleryUsageAnswer({
        media: service({}, { usageFails: true }).media,
        caller: caller(),
        index: () => async () => items,
      }),
    ).toEqual(unknown);
    expect(
      await galleryUsageAnswer({
        media: service({}, { usage }).media,
        caller: caller(),
        index: () => null,
      }),
    ).toEqual(unknown);
    spy.mockRestore();
  });
  it("counts every item the caller can open with everyItem (livedesign's rule)", async () => {
    const { media } = service({}, { usage });
    const answer = await galleryUsageAnswer({
      media,
      caller: caller(),
      index: () => async () => items,
      everyItem: true,
    });
    expect(answer).toMatchObject({ body: { usage: { a1: [{ id: 'plan-2' }, { id: 'plan-1' }] } } });
  });

  it('never asks the index when nothing places a picture', async () => {
    const { media } = service({}, { usage: { usage: {} } });
    const index = vi.fn(() => null);
    expect(await galleryUsageAnswer({ media, caller: caller(), index })).toEqual({
      status: 200,
      body: { usage: {}, unchecked: [], library: [] },
    });
    expect(index).not.toHaveBeenCalled();
  });
});

describe('galleryDeleteAnswer', () => {
  it("deletes the caller's own picture", async () => {
    const { media, removed } = service({});
    const heard: string[] = [];
    const answer = await galleryDeleteAnswer({
      media,
      caller: caller(),
      imageId: 'a1',
      onRemoved: (id) => heard.push(id),
    });
    expect(answer).toEqual({ status: 200, body: { ok: true } });
    expect(removed).toEqual([['ada', 'a1']]);
    expect(heard).toEqual(['a1']);
  });

  it("lets a team's admin alone delete its picture: admin_only for a member, 404 outside", async () => {
    const { media, removed } = service({});
    expect(
      await galleryDeleteAnswer({ media, caller: caller('t1', MEMBER), imageId: 'x' }),
    ).toEqual({
      status: 403,
      body: { error: 'admin_only' },
    });
    expect(
      await galleryDeleteAnswer({ media, caller: caller('t1', OUTSIDER), imageId: 'x' }),
    ).toEqual({ notFound: true });
    expect(removed).toEqual([]);
    expect(await galleryDeleteAnswer({ media, caller: caller('t1', ADMIN), imageId: 'x' })).toEqual(
      {
        status: 200,
        body: { ok: true },
      },
    );
    expect(removed).toEqual([['team:t1', 'x']]);
  });

  it("passes the service's refusal on, and its own failure as unavailable", async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(
      await galleryDeleteAnswer({
        media: service({}, { removeFails: 404 }).media,
        caller: caller(),
        imageId: 'x',
      }),
    ).toEqual({ status: 404, body: { error: 'nope' } });
    expect(
      await galleryDeleteAnswer({
        media: service({}, { removeFails: 502 }).media,
        caller: caller(),
        imageId: 'x',
      }),
    ).toEqual({ unavailable: true });
    spy.mockRestore();
  });
});

// media.md "A person's own space": the caller's own gallery is their space's once it is converted.
describe("a person's own space", () => {
  const SPACE = 'my_ada';
  const own = (role: string): GalleryTeamClaim[] => [{ id: SPACE, name: 'Ada', role, own: true }];
  const beas: GalleryTeamClaim[] = [{ id: SPACE, name: 'Ada', role: 'admin' }];

  it('says who asks, and remembers what only the caller sees as theirs', async () => {
    const only = { ...image('p'), private: true as const };
    const { media, calls } = service({ [`team:${SPACE}`]: [only, image('q')] });
    const heard: [string, string][] = [];
    const answer = await galleryListAnswer({
      media,
      caller: caller(SPACE, own('admin')),
      onListed: (id, owner) => heard.push([id, owner]),
    });
    expect(calls.list).toHaveBeenCalledWith(`team:${SPACE}`, 'ada');
    expect(heard).toEqual([
      ['p', 'ada'],
      ['q', `team:${SPACE}`],
    ]);
    expect(answer).toMatchObject({ body: { space: { id: SPACE, name: 'Ada', admin: true } } });
    expect(JSON.stringify(answer)).not.toMatch(/private|own/);
    // Bea's picker names her.
    await galleryListAnswer({
      media,
      caller: caller(null, beas, 'bea'),
      pickerItem: async () => ({ level: 'edit', team: SPACE }),
    });
    expect(calls.list).toHaveBeenLastCalledWith(`team:${SPACE}`, 'bea');
  });

  it('names every item that places its pictures, whoever made it', async () => {
    const placed = { a1: [{ app: 'liveplanner.app', document: 'plan-2' }] };
    const items = [
      { id: 'plan-2', app: 'liveplanner', title: "Bea's", ownerId: 'bea', trashedAt: null },
    ];
    const used = async (space?: true) =>
      galleryUsageAnswer({
        media: service({}, { usage: { usage: placed, ...(space ? { space } : {}) } }).media,
        caller: caller(),
        index: () => async () => items,
      });
    expect(await used()).toMatchObject({ body: { usage: {} } });
    expect(await used(true)).toMatchObject({ body: { usage: { a1: [{ id: 'plan-2' }] } } });
  });

  it("deletes the space's pictures for its admin alone, asking only when it matters", async () => {
    const { media, calls } = service({});
    const remove = async (teams: GalleryTeamClaim[]) => {
      const asker = caller(null, teams);
      const answer = await galleryDeleteAnswer({ media, caller: asker, imageId: 'x' });
      return { answer, asked: asker.asked.length };
    };
    expect(await remove(own('member'))).toEqual({
      answer: { status: 200, body: { ok: true } },
      asked: 0,
    });
    const refusal = { ok: false as const, status: 403, body: { error: 'admin_only' } };
    calls.remove.mockResolvedValueOnce(refusal);
    expect(await remove(own('member'))).toMatchObject({ answer: { status: 403 }, asked: 1 });
    calls.remove.mockResolvedValueOnce(refusal);
    expect(await remove(own('admin'))).toMatchObject({ answer: { status: 200 }, asked: 1 });
    expect(calls.remove).toHaveBeenLastCalledWith('ada', 'x', { viewer: 'ada', admin: true });
  });
});
