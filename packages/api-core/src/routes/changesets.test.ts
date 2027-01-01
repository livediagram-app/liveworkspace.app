import type { AccessLevel } from '@liveworkspace/api-schema/access-levels';
import { agentPresenceStamps } from '@liveworkspace/api-kit/agent-presence-stamps';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ChangesetFields } from '../changeset-store';
import type { ItemRouteContext } from './access';
import { createChangesetRoutes, type ChangesetRouteBindings, type ShownAgent } from './changesets';

// The changeset routes' own decisions over stand-ins: whose write is let in, what each refusal answers, what a history
// shows whom and when an agent is shown to the room. Each product's changesets.test.ts runs its binding on real SQLite.

type Item = { id: string; ownerId: string; teamId: string | null; tabs: { id: string }[] };
type Ctx = ItemRouteContext<object>;
type Body = { summary: string };
type Bindings = ChangesetRouteBindings<Ctx, Item, ChangesetFields, Body>;

const item: Item = { id: 'i1', ownerId: 'user_ana', teamId: null, tabs: [{ id: 't1' }] };
const record = (over: Partial<ChangesetFields> = {}): ChangesetFields => ({
  id: 'c1',
  tabId: 't1',
  rev: 4,
  baseRev: 3,
  authorId: 'user_ana',
  authorName: 'Ana',
  authorColor: '#111111',
  tokenId: 'k1',
  summary: 'Adds a box',
  fingerprints: { before: {}, after: {} },
  counts: { added: 1, changed: 0, removed: 0 },
  createdTab: false,
  revertOf: null,
  createdAt: 9,
  ...over,
});

let n = 0;
function setup(
  over: {
    write?: boolean;
    read?: boolean;
    scope?: string | null;
    access?: null;
    owner?: string | Response;
    item?: Item | null;
    record?: ChangesetFields | null;
    part?: string | null;
    participant?: { name?: string | null; color?: string | null } | null;
    setting?: Response;
    shown?: AccessLevel | null;
    submit?: Bindings['submit'];
    noteWrite?: Bindings['noteWrite'];
    result?: { status: number; body: unknown };
    refusesGoneTab?: boolean;
  } = {},
) {
  const written = over.result ?? { status: 200, body: { changeset: { id: 'c2' } } };
  const run = vi.fn(async (_call: object) => written);
  const revert = vi.fn(async (_call: object) => written);
  const listChangesets = vi.fn(async (_env: object, _id: string, _opts: object) => [record()]);
  const shown: ShownAgent[] = [];
  const waits: Promise<unknown>[] = [];
  const held =
    over.access === null
      ? null
      : { role: 'edit' as const, tabScope: over.scope ?? null, shareCode: null, community: false };
  const routes = createChangesetRoutes<Ctx, Item, ChangesetFields, Body>({
    collection: 'items',
    logId: 'itemId',
    limits: { default: 20, max: 100 },
    json: (body, init) => Response.json(body, init),
    notFound: () => Response.json({ error: 'not_found' }, { status: 404 }),
    access: {
      requireOwner: () => over.owner ?? 'user_ana',
      gateRead: async () => over.read ?? true,
      gateGrant: async () => held,
      grantOn: () => held,
      gateWrite: async () => over.write ?? true,
      deniedWrite: (_ctx, _id, tabId) => new Response(`denied ${tabId}`, { status: 403 }),
      writeRefusal: () => over.setting ?? null,
      missingItem: async () => new Response('missing', { status: 404 }),
      shownLevel: async () => (over.shown === undefined ? 'edit' : over.shown),
    },
    store: {
      getItem: async () => (over.item === undefined ? item : over.item),
      getChangeset: async () => (over.record === undefined ? record() : over.record),
      getChangesetPart: async () => over.part ?? null,
      listChangesets,
      getParticipant: async () =>
        over.participant === undefined ? { name: 'Ana', color: '#111111' } : over.participant,
    },
    submit: over.submit ?? {
      parse: (raw) =>
        raw === undefined
          ? { ok: false, refusal: { status: 400, body: { error: 'invalid_json' } } }
          : { ok: true, value: raw as Body },
      run,
      refusesGoneTab: over.refusesGoneTab ?? true,
      redact: (element: { secret: boolean }) => (element.secret ? undefined : 'redacted'),
    },
    revert,
    noteWrite: over.noteWrite ?? null,
    recordView: (segments) =>
      segments[5] === 'before'
        ? async (_ctx, _item, r, owner) => Response.json({ r: r.id, owner })
        : null,
    agentFields: () => ({ credit: 'Claude' }),
    showAgent: async (_env, _id, agent) => shown.push(agent),
  });
  const ctxOf = (method: string, path: string, body?: string, more: Partial<Ctx> = {}): Ctx => {
    const url = new URL(`https://api.test/api${path}`);
    return {
      request: new Request(url, { method, ...(body === undefined ? {} : { body }) }),
      env: {},
      url,
      segments: url.pathname.slice(1).split('/'),
      accountUserId: null,
      verifiedUserId: null,
      accountEmail: null,
      resolveOwner: () => 'user_ana',
      waitUntil: (p) => void waits.push(p),
      ...more,
    };
  };
  const ask = (method: string, path: string, body?: string, more?: Partial<Ctx>) =>
    routes.handleChangesetRoutes(ctxOf(method, path, body, more));
  return { routes, ctxOf, ask, run, revert, listChangesets, shown, waits };
}

const SUBMIT = '/items/i1/tabs/t1/changesets';
const HISTORY = '/items/i1/changesets';
const REVERT = `${HISTORY}/c1/revert`;
// A token nothing has stamped yet, so each case starts outside the stamp window.
const token = () => ({ id: `token-${n++}` });

afterEach(() => void vi.restoreAllMocks());

describe('which paths are changeset routes', () => {
  it.each([
    ['GET', '/items'],
    ['GET', '/others/i1/changesets'],
    ['GET', SUBMIT],
    ['POST', HISTORY],
    ['GET', REVERT],
    ['GET', `${HISTORY}/c1/after`],
    ['POST', `${HISTORY}/c1/before`],
    ['DELETE', `${HISTORY}/c1`],
  ])('leaves %s %s to the other routes', async (method, path) => {
    expect(await setup().ask(method, path)).toBeNull();
  });

  it('answers nobody, a missing item and a missing changeset', async () => {
    const nobody = new Response(null, { status: 400 });
    expect(await setup({ owner: nobody }).ask('GET', HISTORY)).toBe(nobody);
    expect(await (await setup({ item: null }).ask('GET', HISTORY))!.text()).toBe('missing');
    expect((await setup({ record: null }).ask('GET', `${HISTORY}/c1`))!.status).toBe(404);
  });
});

describe('a submit', () => {
  it('runs the request for its author and answers what came back', async () => {
    const { ask, run, shown } = setup();
    const res = (await ask('POST', `${SUBMIT}?dryRun=1`, '{"summary":"x"}'))!;
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ changeset: { id: 'c2' } });
    expect(run.mock.calls[0]![0]).toMatchObject({
      item,
      tabId: 't1',
      request: { summary: 'x' },
      dryRun: true,
      author: { id: 'user_ana', name: 'Ana', color: '#111111' },
      tokenId: null,
      waitUntil: expect.any(Function),
    });
    // A person's write leaves agent presence alone.
    expect(shown).toEqual([]);
  });

  it('is refused by the gate before anything else is read', async () => {
    const { ask, run } = setup({ write: false, setting: new Response(null, { status: 409 }) });
    const res = (await ask('POST', SUBMIT, '{}'))!;
    expect([res.status, await res.text()]).toEqual([403, 'denied t1']);
    expect(run).not.toHaveBeenCalled();
  });

  it('never makes a confined grant’s gone tab, unless the product’s submit answers that', async () => {
    const gone = { ...item, tabs: [] };
    const refused = setup({ scope: 't1', item: gone });
    expect((await refused.ask('POST', SUBMIT, '{}'))!.status).toBe(404);
    expect(refused.run).not.toHaveBeenCalled();
    const own = setup({ scope: 't1', item: gone, refusesGoneTab: false });
    expect((await own.ask('POST', SUBMIT, '{}'))!.status).toBe(200);
    expect((await setup({ scope: 't1' }).ask('POST', SUBMIT, '{}'))!.status).toBe(200);
    // Whoever holds the whole item may make one.
    expect((await setup({ item: gone }).ask('POST', SUBMIT, '{}'))!.status).toBe(200);
    expect((await setup({ access: null }).ask('POST', SUBMIT, '{}'))!.status).toBe(200);
  });

  it('answers the item’s own setting, and a body it cannot read', async () => {
    const setting = new Response(null, { status: 409 });
    expect(await setup({ setting }).ask('POST', SUBMIT, '{}')).toBe(setting);
    const unread = (await setup().ask('POST', SUBMIT, '{'))!;
    expect([unread.status, await unread.json()]).toEqual([400, { error: 'invalid_json' }]);
  });

  it('answers a retired submit after the gate', async () => {
    const submit = { retired: (id: string, tab: string) => new Response(`${id} ${tab}`) };
    expect(await (await setup({ submit }).ask('POST', SUBMIT))!.text()).toBe('i1 t1');
    expect((await setup({ submit, write: false }).ask('POST', SUBMIT))!.status).toBe(403);
  });

  it('hides comment authors in a conflict from everyone but the owner', async () => {
    const conflicts = [{ now: { secret: false } }, { now: { secret: true } }, { now: null }];
    const result = { status: 409, body: { error: 'conflict', conflicts } };
    const asked = async (owner: string) =>
      (await (await setup({ result, owner }).ask('POST', SUBMIT, '{}'))!.json()) as object;
    expect(await asked('user_ana')).toEqual(result.body);
    expect(await asked('user_bo')).toEqual({
      error: 'conflict',
      conflicts: [{ now: 'redacted' }, { now: null }, { now: null }],
    });
    const plain = { status: 200, body: { dryRun: true } };
    const res = await setup({ result: plain, owner: 'user_bo' }).ask('POST', SUBMIT, '{}');
    expect(await res!.json()).toEqual({ dryRun: true });
  });
});

describe('the history', () => {
  it('lists the changesets, the token named to their author alone', async () => {
    const { ask, listChangesets } = setup();
    const mine = (await (await ask('GET', HISTORY))!.json()) as { changesets: object[] };
    expect(mine.changesets[0]).toEqual({
      id: 'c1',
      tabId: 't1',
      rev: 4,
      author: { name: 'Ana', color: '#111111' },
      agent: true,
      credit: 'Claude',
      tokenId: 'k1',
      summary: 'Adds a box',
      counts: { added: 1, changed: 0, removed: 0 },
      revertOf: null,
      createdAt: 9,
    });
    expect(listChangesets).toHaveBeenCalledWith({}, 'i1', { limit: 20 });
    const theirs = await setup({ owner: 'user_bo' }).ask('GET', HISTORY);
    expect(((await theirs!.json()) as { changesets: object[] }).changesets[0]).not.toHaveProperty(
      'tokenId',
    );
  });

  it('takes a tab and a limit, and refuses a limit that is not one', async () => {
    const { ask, listChangesets } = setup();
    await ask('GET', `${HISTORY}?tab=t9&limit=100`);
    expect(listChangesets).toHaveBeenCalledWith({}, 'i1', { limit: 100, tabId: 't9' });
    for (const limit of ['0', '101', '-1', 'ten', '']) {
      expect((await ask('GET', `${HISTORY}?limit=${limit}`))!.status).toBe(400);
    }
  });

  it('shows a confined grant its own tab’s alone, and nobody else anything', async () => {
    const { ask, listChangesets } = setup({ scope: 't1' });
    const other = await ask('GET', `${HISTORY}?tab=t2`);
    expect(await other!.json()).toEqual({ changesets: [] });
    expect(listChangesets).not.toHaveBeenCalled();
    await ask('GET', HISTORY);
    await ask('GET', `${HISTORY}?tab=t1`);
    for (const call of listChangesets.mock.calls) expect(call[2]).toMatchObject({ tabId: 't1' });
    expect((await setup({ access: null }).ask('GET', HISTORY))!.status).toBe(404);
  });

  it('answers one with its result lines, and the product’s own view of it', async () => {
    const lines = JSON.stringify({ results: [{ mark: '-' }], text: '- a box' });
    const whole = await setup({ part: lines }).ask('GET', `${HISTORY}/c1`);
    expect(await whole!.json()).toMatchObject({
      changeset: { id: 'c1' },
      results: [{ mark: '-' }],
      text: '- a box',
    });
    const bare = await setup().ask('GET', `${HISTORY}/c1`);
    expect(await bare!.json()).toMatchObject({ results: [], text: '' });
    const view = await setup().ask('GET', `${HISTORY}/c1/before`);
    expect(await view!.json()).toEqual({ r: 'c1', owner: 'user_ana' });
  });

  it('reads one as missing to who cannot read its tab', async () => {
    const { ask } = setup({ read: false });
    expect((await ask('GET', `${HISTORY}/c1`))!.status).toBe(404);
    expect((await ask('GET', `${HISTORY}/c1/before`))!.status).toBe(404);
  });
});

describe('a revert', () => {
  it('reverts for whoever may write the changeset’s tab', async () => {
    const { ask, revert } = setup({ read: false });
    expect((await ask('POST', REVERT))!.status).toBe(200);
    expect(revert.mock.calls[0]![0]).toMatchObject({ item, record: { id: 'c1' }, tokenId: null });
    const refused = setup({ write: false });
    expect((await refused.ask('POST', REVERT))!.status).toBe(403);
    expect(refused.revert).not.toHaveBeenCalled();
    const setting = new Response(null, { status: 409 });
    expect(await setup({ setting }).ask('POST', REVERT)).toBe(setting);
  });
});

describe('what follows a write', () => {
  it('keeps what the product notes of it, before the answer', async () => {
    const noteWrite = vi.fn(async () => undefined);
    const { ask } = setup({ noteWrite });
    await ask('POST', SUBMIT, '{}');
    await ask('POST', REVERT);
    expect(noteWrite).toHaveBeenCalledTimes(2);
  });

  it('shows a token’s written change to the room, at the edit level', async () => {
    const { ask, shown, waits } = setup({ access: null });
    await ask('POST', SUBMIT, '{}', { token: { id: 'k9' } });
    await Promise.all(waits);
    expect(shown).toEqual([
      expect.objectContaining({ tokenId: 'k9', tabId: 't1', role: 'edit', shareCode: null }),
    ]);
  });

  it.each([
    ['a dry run', { status: 200, body: { dryRun: true } }],
    ['a refusal', { status: 409, body: { changeset: {} } }],
    ['an empty answer', { status: 200, body: null }],
  ])('leaves presence alone after %s', async (_what, result) => {
    const { ask, shown, waits } = setup({ result });
    await ask('POST', SUBMIT, '{}', { token: { id: 'k1' } });
    await Promise.all(waits);
    expect(shown).toEqual([]);
  });

  it('answers all the same where nothing can outlive the response', async () => {
    const { ask, run, shown } = setup();
    const res = await ask('POST', SUBMIT, '{}', { token: token(), waitUntil: undefined });
    expect(res!.status).toBe(200);
    expect(run.mock.calls[0]![0]).not.toHaveProperty('waitUntil');
    expect(shown).toEqual([]);
  });
});

describe('a token’s read', () => {
  const read = async (
    over: Parameters<typeof setup>[0],
    more: Partial<Ctx> = { token: token() },
    times = 1,
  ) => {
    const made = setup(over);
    for (let i = 0; i < times; i += 1) {
      made.routes.refreshAfterRead(
        made.ctxOf('GET', '/items/i1', undefined, more),
        item,
        't1',
        'u',
      );
    }
    await Promise.all(made.waits);
    return made.shown;
  };

  it('shows it at the level the gates give it, once in a window', async () => {
    expect(await read({ shown: 'view' }, { token: token() }, 2)).toEqual([
      expect.objectContaining({ role: 'view', name: 'Ana' }),
    ]);
    expect(await read({ access: null, participant: null }, { token: token() })).toEqual([
      expect.objectContaining({ name: 'Someone', color: '#0ea5e9', shareCode: null }),
    ]);
  });

  it('shows nothing where the product says so, for a person, or with nothing to outlive the answer', async () => {
    expect(await read({ shown: null })).toEqual([]);
    expect(await read({}, {})).toEqual([]);
    expect(await read({}, { token: token(), waitUntil: undefined })).toEqual([]);
  });

  it('logs a stamp that failed and throws nothing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.spyOn(agentPresenceStamps, 'shouldStamp').mockReturnValue(true);
    const made = setup();
    const ctx = made.ctxOf('GET', '/items/i1', undefined, { token: token() });
    Object.defineProperty(made.shown, 'push', {
      value: () => {
        throw new Error('down');
      },
    });
    made.routes.refreshAfterRead(ctx, item, 't1', 'u');
    await Promise.all(made.waits);
    expect(warn).toHaveBeenCalledWith('[agent-presence] read stamp failed', {
      itemId: 'i1',
      tabId: 't1',
      error: 'Error: down',
    });
  });
});
