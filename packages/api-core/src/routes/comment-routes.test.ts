import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import type { StoredComment } from '../comments';
import {
  createCommentRoutes,
  type CommentDelta,
  type CommentEdit,
  type CommentReact,
  type CommentRouteBindings,
} from './comment-routes';
import type { CommentContext } from './comment-list';

type Env = { name: string };
type Ctx = CommentContext<Env>;
type Item = { id: string; ownerId: string; teamId: string | null };
type Thread = { comments: StoredComment[]; resolved: boolean };
type El = { id: string; type: string; thread?: Thread };
type Tab = { id: string; rev: number; orderIndex: number; elements: El[] };
type Cell = { cell: string };
type Bindings = CommentRouteBindings<
  Env,
  Ctx,
  Item,
  El,
  Tab,
  Cell,
  string,
  CommentEdit | CommentReact
>;
type Delta = CommentDelta<Cell> | CommentEdit | CommentReact;

const OWNER = 'user_owner';
const comment = (id: string, over: Partial<StoredComment> = {}): StoredComment => ({
  id,
  text: `text ${id}`,
  createdAt: 1,
  authorName: 'Ana',
  authorColor: '#111',
  authorId: 'user_ana',
  ...over,
});
const box = (id: string, comments: StoredComment[] = [], resolved = false): El => ({
  id,
  type: 'shape',
  ...(comments.length ? { thread: { comments, resolved } } : {}),
});

// What the products' own elements do with each delta; a thread holds two comments here.
function apply(el: El, delta: Delta): El {
  const thread = el.thread ?? { comments: [], resolved: false };
  if (delta.kind === 'comment-add')
    return thread.comments.length >= 2
      ? el
      : { ...el, thread: { comments: [...thread.comments, delta.comment], resolved: false } };
  if (delta.kind === 'comment-resolve')
    return { ...el, thread: { ...thread, resolved: delta.resolved } };
  if (delta.kind === 'comment-edit') {
    const comments = thread.comments.map((c) =>
      c.id === delta.commentId ? { ...c, text: delta.text, editedAt: delta.editedAt } : c,
    );
    return { ...el, thread: { ...thread, comments } };
  }
  return delta.kind === 'comment-react' && delta.on ? { ...el, thread: { ...thread } } : el;
}

function kit(elements: El[], over: Partial<Bindings> = {}) {
  const tab: Tab = { id: 't1', rev: 1, orderIndex: 0, elements };
  const stale = new Error('stale');
  const relayed: Delta[] = [];
  const emailOwner = vi.fn<Bindings['emailOwner']>(async () => {});
  const emailMentioned = vi.fn<NonNullable<Bindings['emailMentioned']>>(async () => {});
  const push = vi.fn<Bindings['push']>(async () => {});
  const writeOver = vi.fn<Bindings['writeOver']>(async (_ctx, _id, next) => {
    tab.elements = next.elements;
    tab.rev += 1;
  });
  const routes = createCommentRoutes<
    Env,
    Ctx,
    Item,
    El,
    Tab,
    Cell,
    string,
    CommentEdit | CommentReact
  >({
    idKey: 'itemId',
    ownVerb: 'own',
    json: (body, init) => Response.json(body, init),
    answers: {
      noContent: () => new Response(null, { status: 204 }),
      notFound: () => Response.json({ error: 'not_found' }, { status: 404 }),
      forbidden: () => Response.json({ error: 'forbidden' }, { status: 403 }),
      badRequest: (error) => Response.json({ error }, { status: 400 }),
      methodNotAllowed: () => new Response(null, { status: 405 }),
      payloadTooLarge: () => new Response(null, { status: 413 }),
    },
    agentHeaders: { client: 'x-client', frontDoor: 'x-door' } as never,
    requireOwner: (ctx) => ctx.resolveOwner() ?? new Response(null, { status: 401 }),
    readBody: async (ctx) => {
      const body = await ctx.request.json<Record<string, unknown> | null>();
      return body ?? Response.json({ error: 'body' }, { status: 400 });
    },
    getItem: async (_env, id) => (id === 'D' ? { id, ownerId: OWNER, teamId: 'team' } : null),
    missingItem: async () => new Response(null, { status: 410 }),
    gateRead: async () => true,
    gateParticipate: async (_ctx, _item, tabId) => tabId !== 'shut',
    deniedParticipate: async () => Response.json({ error: 'look_only' }, { status: 403 }),
    deniedOnTab: async () => new Response(null, { status: 403 }),
    grantOn: () => null,
    tabIdsWithComments: async () => [],
    threadsOf: () => [],
    getTab: async (_env, _id, tabId) => (tabId === 't1' ? { ...tab } : null),
    getParticipant: async (_env, id) => (id === 'guest' ? null : { name: 'Sam', color: '#222' }),
    writeOver,
    isTabRevStale: (err) => err === stale,
    storeTab: async (write) => {
      await write();
      return true;
    },
    applyElementDelta: apply,
    findCommentHost: (all, id) => {
      const el = all.find((e) => e.thread?.comments.some((c) => c.id === id));
      return el
        ? { comment: el.thread!.comments.find((c) => c.id === id)!, elementId: el.id, cell: 'r:c' }
        : null;
    },
    removeComment: (all, id) =>
      all.map((el) =>
        el.thread
          ? {
              ...el,
              thread: { ...el.thread, comments: el.thread.comments.filter((c) => c.id !== id) },
            }
          : el,
      ),
    relayElementDelta: async (_env, _id, _tab, _element, delta) => void relayed.push(delta),
    takesSentName: false,
    readCommentFields: null,
    places: null,
    threadAt: (el) => el.thread,
    fullError: 'thread_full',
    hosts: null,
    emailEnabled: () => true,
    emailOwner,
    emailMentioned,
    mentionedAt: (tabId) => tabId,
    push,
    edits: true,
    isReact: ({ segments }) => segments[7] === 'react',
    notAiMessage: 'only an agent’s',
    ...over,
  });
  type Call = {
    body?: unknown;
    owner?: string | null;
    token?: string;
    tab?: string;
    item?: string;
  };
  async function call(method: string, rest: string, c: Call = {}) {
    const waits: Promise<unknown>[] = [];
    const path = `/api/${c.item ?? 'D'}/tabs/${c.tab ?? 't1'}/comments${rest}`;
    const res = await routes.handleCommentRoutes({
      env: { name: 'env' },
      request: new Request(`https://x.test${path}`, {
        method,
        ...(method === 'GET' ? {} : { body: JSON.stringify(c.body ?? null) }),
      }),
      url: new URL(`https://x.test${path}`),
      // `/api/<item>` sits where a product's `/api/<items>/<item>` does.
      segments: ['', ...path.split('/').slice(1)],
      token: c.token ? { id: c.token, name: 'Bot' } : null,
      accountEmail: null,
      resolveOwner: () => (c.owner === undefined ? OWNER : c.owner),
      waitUntil: (p) => void waits.push(p),
    });
    await Promise.all(waits);
    return res;
  }
  const saw = async (res: Response | null) => [
    res!.status,
    res!.status === 204 ? null : (await res!.json<{ error?: string }>()).error,
  ];
  return {
    ...routes,
    call,
    saw,
    tab,
    relayed,
    stale,
    writeOver,
    emailOwner,
    emailMentioned,
    push,
  };
}

let info: MockInstance<typeof console.info>;
beforeEach(() => void (info = vi.spyOn(console, 'info').mockImplementation(() => {})));
afterEach(() => void vi.restoreAllMocks());

describe('who may write', () => {
  const VERBS = [
    ['POST', ''],
    ['PUT', '/c1'],
    ['DELETE', '/c1'],
    ['POST', '/c1/reply'],
    ['POST', '/c1/resolve'],
    ['POST', '/c1/reopen'],
    ['POST', '/c1/react'],
  ] as const;

  it.each(VERBS)(
    'refuses %s %s to nobody, to a Viewer and on a missing item',
    async (method, rest) => {
      const { call, writeOver } = kit([box('a', [comment('c1', { authorId: OWNER })])]);
      const body = { elementId: 'a', text: 'hi', emoji: 'heart', on: true };
      expect((await call(method, rest, { body, owner: null }))!.status).toBe(401);
      expect((await call(method, rest, { body, item: 'gone' }))!.status).toBe(410);
      expect((await call(method, rest, { body, tab: 'shut' }))!.status).toBe(403);
      expect((await call(method, rest, { body, tab: 't9' }))!.status).toBe(404);
      expect(writeOver).not.toHaveBeenCalled();
    },
  );

  it.each(VERBS.filter(([method, rest]) => method !== 'DELETE' && !/resolve|reopen/.test(rest)))(
    'refuses %s %s a body it cannot read',
    async (method, rest) => {
      expect(await kit([]).saw(await kit([]).call(method, rest))).toEqual([400, 'body']);
    },
  );

  it.each(VERBS.slice(1))(
    'answers 404 to %s %s on a comment that is not there',
    async (method, rest) => {
      const { call, saw } = kit([box('a')]);
      const body = { text: 'hi', emoji: 'heart', on: true };
      expect(await saw(await call(method, rest, { body }))).toEqual([404, 'not_found']);
    },
  );
});

describe('add', () => {
  it('stamps the author, writes at the revision read and tells the room without their id', async () => {
    const { call, tab, relayed, writeOver, push, emailOwner } = kit([box('a')]);
    const res = await call('POST', '', {
      body: { elementId: 'a', text: ' hi ' },
      owner: 'user_ana',
    });
    expect(res!.status).toBe(201);
    const { comment: made } = await res!.json<{ comment: StoredComment }>();
    expect(made).toMatchObject({
      text: 'hi',
      authorName: 'Sam',
      authorColor: '#222',
      authorId: 'user_ana',
    });
    expect(tab.elements[0]!.thread!.comments).toEqual([made]);
    expect(writeOver.mock.calls[0]!.slice(1)).toEqual([
      'D',
      expect.objectContaining({ rev: 1, elements: tab.elements }),
      expect.objectContaining({ rev: 1, elements: [box('a')] }),
    ]);
    const { authorId: _a, ...seen } = made;
    expect(relayed).toEqual([{ kind: 'comment-add', comment: seen }]);
    expect(emailOwner).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0]![2]).toMatchObject({
      tabId: 't1',
      authorId: 'user_ana',
      authorName: 'Sam',
      previous: [{ id: 'a' }],
    });
    expect(info).toHaveBeenCalledWith('[comments] added', {
      itemId: 'D',
      tabId: 't1',
      agent: false,
    });
  });

  it('signs a comment with the name sent only where the product takes one, from a person with none', async () => {
    const signed = async (over: Partial<Bindings>, who: object) => {
      const body = { elementId: 'a', text: 'hi', name: `  ${'n'.repeat(81)} ` };
      const res = await kit([box('a')], over).call('POST', '', { body, ...who });
      const { comment: made } = await res!.json<{ comment: StoredComment }>();
      return [made.authorName, made.authorColor];
    };
    const takes = { takesSentName: true };
    expect(await signed(takes, { owner: 'guest' })).toEqual(['n'.repeat(80), '#94a3b8']);
    expect(await signed(takes, { owner: 'guest', token: 'tok_1' })).toEqual([
      'Anonymous',
      '#94a3b8',
    ]);
    expect(await signed(takes, { owner: 'user_ana' })).toEqual(['Sam', '#222']);
    expect(await signed({}, { owner: 'guest' })).toEqual(['Anonymous', '#94a3b8']);
    const unnamed = await kit([box('a')], takes).call('POST', '', {
      body: { elementId: 'a', text: 'hi', name: 5 },
      owner: 'guest',
    });
    expect(await unnamed!.json()).toMatchObject({ comment: { authorName: 'Anonymous' } });
  });

  it('marks an agent’s, and keeps its token from the room', async () => {
    const { call, relayed, push } = kit([box('a')]);
    const body = { elementId: 'a', text: 'hi', needsResponse: true };
    const res = await call('POST', '', { body, token: 'tok_1' });
    const { comment: made } = await res!.json<{ comment: StoredComment }>();
    expect(made).toMatchObject({ tokenId: 'tok_1', ai: true, needsResponse: true });
    expect(JSON.stringify(relayed)).not.toContain('tok_1');
    expect(push).not.toHaveBeenCalled();
  });

  it('refuses a missing element, no text, long text and an element that takes none', async () => {
    const { call, saw } = kit([box('a'), { id: 'line', type: 'arrow' }]);
    const add = async (body: object) => saw(await call('POST', '', { body }));
    expect(await add({ text: 'hi' })).toEqual([400, 'missing elementId']);
    expect(await add({ elementId: 'a', text: 5 })).toEqual([400, 'missing text']);
    expect(await add({ elementId: 'a', text: 'x'.repeat(2001) })).toEqual([400, 'text too long']);
    expect(await add({ elementId: 'line', text: 'hi' })).toEqual([404, 'not_found']);
    expect(await add({ elementId: 'gone', text: 'hi' })).toEqual([404, 'not_found']);
  });

  it('answers 409 on a full thread, telling nobody', async () => {
    const { call, saw, emailOwner, relayed } = kit([box('a', [comment('c1'), comment('c2')])]);
    const body = { elementId: 'a', text: 'hi' };
    expect(await saw(await call('POST', '', { body, owner: 'guest' }))).toEqual([
      409,
      'thread_full',
    ]);
    expect([emailOwner.mock.calls.length, relayed.length]).toEqual([0, 0]);
  });

  it('takes the product’s own fields, or its refusal', async () => {
    const readCommentFields: Bindings['readCommentFields'] = ({ label }) =>
      label === 'odd' ? Response.json({ error: 'label' }, { status: 400 }) : { label };
    const { call, saw } = kit([box('a')], { readCommentFields });
    const add = (label: string) =>
      call('POST', '', { body: { elementId: 'a', text: 'hi', label } });
    expect(await saw(await add('odd'))).toEqual([400, 'label']);
    expect(await (await add('review'))!.json()).toMatchObject({ comment: { label: 'review' } });
  });

  it('starts a thread on an element its product makes, telling the room of it first', async () => {
    const relay = vi.fn(async () => {});
    const make = (_tab: Tab, id: string) => (id === 'made' ? box(id) : null);
    const { call, saw, tab, relayed } = kit([box('a')], { hosts: { make, relay } });
    const add = (elementId: string) => call('POST', '', { body: { elementId, text: 'hi' } });
    expect((await add('made'))!.status).toBe(201);
    expect(tab.elements.map((el) => el.id)).toEqual(['a', 'made']);
    expect(relay).toHaveBeenCalledWith({ name: 'env' }, 'D', 't1', box('made'), tab.elements);
    expect(relayed).toHaveLength(1);
    expect(await saw(await add('other'))).toEqual([404, 'not_found']);
    expect((await add('a'))!.status).toBe(201);
    expect(relay).toHaveBeenCalledTimes(1);
  });
});

describe('a thread that sits somewhere on its element', () => {
  const at = (over: Partial<NonNullable<Bindings['places']>> = {}): Partial<Bindings> => ({
    places: {
      read: ({ cell }) =>
        typeof cell === 'string' ? { cell } : Response.json({ error: 'cell' }, { status: 400 }),
      ofHost: ({ cell }) => (cell === undefined ? {} : { cell }),
      refusesReply: () => null,
      refuses: (el) => (el.id === 'b' ? Response.json({ error: 'here' }, { status: 400 }) : null),
      logged: ({ cell }) => ({ cell: cell !== undefined }),
      ...over,
    },
  });

  it('is read, refused, relayed and logged by its product', async () => {
    const { call, saw, relayed } = kit([box('a'), box('b')], at());
    const add = (elementId: string, cell?: string) =>
      call('POST', '', { body: { elementId, text: 'hi', cell } });
    expect(await saw(await add('a'))).toEqual([400, 'cell']);
    expect(await saw(await add('b', 'r:c'))).toEqual([400, 'here']);
    expect((await add('a', 'r:c'))!.status).toBe(201);
    expect(relayed).toMatchObject([{ kind: 'comment-add', cell: 'r:c' }]);
    expect(info).toHaveBeenCalledWith('[comments] added', expect.objectContaining({ cell: true }));
  });

  it('keeps a reply and a resolve on the thread they are about', async () => {
    const { call, relayed } = kit([box('a', [comment('c1')])], at());
    await call('POST', '/c1/reply', { body: { text: 'yes' } });
    await call('POST', '/c1/resolve');
    expect(relayed).toMatchObject([
      { kind: 'comment-add', cell: 'r:c' },
      { kind: 'comment-resolve', resolved: true, cell: 'r:c' },
    ]);
  });

  it('refuses a reply where its product takes none', async () => {
    const refusesReply = () => Response.json({ error: 'retired' }, { status: 400 });
    const { call, saw } = kit([box('a', [comment('c1')])], at({ refusesReply }));
    expect(await saw(await call('POST', '/c1/reply', { body: { text: 'yes' } }))).toEqual([
      400,
      'retired',
    ]);
  });
});

describe('who hears of a comment', () => {
  const mentions = [{ handle: 'Ana', name: 'Ana', userId: 'user_ana' }];
  const add = async (over: Partial<Bindings>, who: { owner?: string; token?: string } = {}) => {
    const k = kit([box('a')], over);
    await k.call('POST', '', { body: { elementId: 'a', text: 'hi @Ana', mentions }, ...who });
    return k;
  };

  it('emails the owner of another’s comment, and the teammates it mentions', async () => {
    const theirs = await add({}, { owner: 'user_ana' });
    expect(theirs.emailOwner).toHaveBeenCalledTimes(1);
    expect(theirs.emailMentioned.mock.calls[0]!.slice(1, 3)).toEqual([
      { id: 'D', ownerId: OWNER, teamId: 'team' },
      'user_ana',
    ]);
    expect(theirs.emailMentioned.mock.calls[0]![4]).toBe('t1');
    expect((await add({})).emailOwner).not.toHaveBeenCalled();
  });

  it('emails nobody with email off, no team, no mention or a token', async () => {
    const off = await add({ emailEnabled: () => false }, { owner: 'user_ana' });
    expect(off.emailOwner).not.toHaveBeenCalled();
    expect(off.push).toHaveBeenCalledTimes(1);
    const alone = async (_env: Env, id: string) => ({ id, ownerId: OWNER, teamId: null });
    expect((await add({ getItem: alone })).emailMentioned).not.toHaveBeenCalled();
    expect((await add({}, { token: 'tok' })).emailMentioned).not.toHaveBeenCalled();
    const plain = kit([box('a')]);
    await plain.call('POST', '', { body: { elementId: 'a', text: 'hi' } });
    expect(plain.emailMentioned).not.toHaveBeenCalled();
    const none = await add({ emailMentioned: null }, { owner: 'user_ana' });
    expect(none.emailOwner).toHaveBeenCalledTimes(1);
  });
});

describe('edit-own and delete-own', () => {
  const mine = comment('c1', { authorId: OWNER });
  const edit = (text: unknown, who = {}) => ['PUT', '/c1', { body: { text }, ...who }] as const;

  it('changes the caller’s own words, and says nothing of the same ones', async () => {
    const { call, tab, relayed } = kit([box('a', [mine]), box('b')]);
    const res = await call(...edit(' new '));
    const { comment: edited } = await res!.json<{ comment: StoredComment }>();
    expect(edited).toMatchObject({ id: 'c1', text: 'new', editedAt: expect.any(Number) });
    expect(tab.elements[0]!.thread!.comments).toEqual([edited]);
    expect(relayed).toEqual([
      { kind: 'comment-edit', commentId: 'c1', text: 'new', editedAt: edited.editedAt },
    ]);
    expect(await (await call(...edit('new')))!.json()).toEqual({ comment: edited });
    expect(relayed).toHaveLength(1);
  });

  it('refuses no text, long text, another’s comment and one credited from the room', async () => {
    const { call, saw } = kit([box('a', [mine])]);
    expect(await saw(await call(...edit('')))).toEqual([400, 'missing text']);
    expect(await saw(await call(...edit('x'.repeat(5001))))).toEqual([400, 'text too long']);
    expect(await saw(await call(...edit('hi', { owner: 'user_ana' })))).toEqual([403, 'forbidden']);
    const credited = kit([box('a', [{ ...mine, roomCredited: true }])]);
    expect(await saw(await credited.call(...edit('hi')))).toEqual([403, 'room_credited']);
    expect((await credited.call('DELETE', '/c1'))!.status).toBe(204);
  });

  it('lets a token change only what an agent wrote', async () => {
    const token = 'tok';
    const { call, saw } = kit([box('a', [mine, { ...mine, id: 'c2', ai: true }])]);
    expect(await saw(await call(...edit('hi', { token })))).toEqual([403, 'not_ai_comment']);
    expect(await saw(await call('DELETE', '/c1', { token }))).toEqual([403, 'not_ai_comment']);
    expect((await call('PUT', '/c2', { body: { text: 'hi' }, token }))!.status).toBe(200);
    expect((await call('DELETE', '/c2', { token }))!.status).toBe(204);
  });

  it('deletes the caller’s own comment alone', async () => {
    const { call, saw, tab, relayed } = kit([box('a', [mine, comment('c2')])]);
    expect(await saw(await call('DELETE', '/c2'))).toEqual([403, 'forbidden']);
    expect((await call('DELETE', '/c1'))!.status).toBe(204);
    expect(tab.elements[0]!.thread!.comments.map((c) => c.id)).toEqual(['c2']);
    expect(relayed).toEqual([{ kind: 'comment-remove', commentId: 'c1' }]);
  });

  it('has no edit where the product takes none', async () => {
    const { call } = kit([box('a', [mine])], { edits: false as true });
    expect(await call(...edit('hi'))).toBeNull();
  });
});

describe('reply, resolve and reopen', () => {
  it('replies on the thread, and refuses what an add does', async () => {
    const { call, saw, tab } = kit([box('a', [comment('c1')], true)]);
    expect(await saw(await call('POST', '/c1/reply', { body: { text: '' } }))).toEqual([
      400,
      'missing text',
    ]);
    expect((await call('POST', '/c1/reply', { body: { text: 'yes' } }))!.status).toBe(201);
    expect(tab.elements[0]!.thread).toMatchObject({
      resolved: false,
      comments: [{}, { text: 'yes' }],
    });
  });

  it('writes nothing when the thread is already so', async () => {
    const { call, tab, writeOver } = kit([box('a', [comment('c1')])]);
    await call('POST', '/c1/reopen');
    expect(writeOver).not.toHaveBeenCalled();
    await call('POST', '/c1/resolve');
    expect(tab.elements[0]!.thread!.resolved).toBe(true);
    await call('POST', '/c1/resolve');
    await call('POST', '/c1/reopen');
    expect(writeOver).toHaveBeenCalledTimes(2);
    expect(info.mock.calls.map((call: unknown[]) => call[0])).toEqual([
      '[comments] reopen unchanged',
      '[comments] resolved',
      '[comments] resolve unchanged',
      '[comments] reopened',
    ]);
  });
});

describe('react', () => {
  const react = (body: object, who = {}) => ['POST', '/c1/react', { body, ...who }] as const;

  it('reacts under the caller’s derived key and profile name, never the body’s', async () => {
    const { call, relayed } = kit([box('a', [comment('c1')])]);
    expect((await call(...react({ emoji: 'heart', on: true, key: 'k' })))!.status).toBe(204);
    await call(...react({ emoji: 'heart', on: true }, { owner: 'guest' }));
    expect(relayed).toMatchObject([{ name: 'Sam' }, { name: 'Anonymous' }]);
    const [mine] = relayed as CommentReact[];
    expect(mine).toMatchObject({
      kind: 'comment-react',
      commentId: 'c1',
      emoji: 'heart',
      on: true,
    });
    expect([mine!.by, mine!.person]).not.toContain('k');
    expect(JSON.stringify(relayed)).not.toContain(OWNER);
  });

  it.each(['', '   '])('reacts as Anonymous under a profile name of %j', async (name) => {
    const getParticipant = async () => ({ name, color: '#222' });
    const { call, relayed } = kit([box('a', [comment('c1')])], { getParticipant });
    await call(...react({ emoji: 'heart', on: true }));
    expect(relayed).toMatchObject([{ name: 'Anonymous' }]);
  });

  it('refuses a token, a bad body and a resolved thread, and takes one back', async () => {
    const { call, saw, relayed } = kit([box('a', [comment('c1')], true)]);
    const on = { emoji: 'heart', on: true };
    expect(await saw(await call(...react(on, { token: 'tok' })))).toEqual([403, 'forbidden']);
    expect(await saw(await call(...react({ ...on, emoji: 'no' })))).toEqual([400, 'unknown emoji']);
    expect(await saw(await call(...react({ emoji: 'heart' })))).toEqual([400, 'missing on']);
    expect(await saw(await call(...react(on)))).toEqual([409, 'thread_resolved']);
    expect((await call(...react({ ...on, on: false })))!.status).toBe(204);
    expect(relayed).toEqual([]);
  });

  it('writes a reaction taken back, and is no route where the product takes none', async () => {
    const takes: Bindings['applyElementDelta'] = (el) => ({ ...el });
    const { call } = kit([box('a', [comment('c1')])], { applyElementDelta: takes });
    await call(...react({ emoji: 'heart', on: false }));
    expect(info).toHaveBeenCalledWith('[comments] unreacted', { itemId: 'D', tabId: 't1' });
    const none = kit([box('a', [comment('c1')])], { isReact: null as never });
    expect(await none.call(...react({ emoji: 'heart', on: true }))).toBeNull();
  });
});

describe('the write', () => {
  const body = { elementId: 'a', text: 'hi' };

  it('repeats once on a lost race, then answers 409', async () => {
    const { call, saw, writeOver, stale } = kit([box('a')]);
    writeOver.mockRejectedValueOnce(stale);
    expect((await call('POST', '', { body }))!.status).toBe(201);
    writeOver.mockRejectedValueOnce(stale).mockRejectedValueOnce(stale);
    expect(await saw(await call('POST', '', { body }))).toEqual([409, 'tab_busy']);
  });

  it('answers a tab over its cap, and throws what it does not know', async () => {
    const full = kit([box('a')], { storeTab: async () => false });
    expect((await full.call('POST', '', { body }))!.status).toBe(413);
    const { call, writeOver } = kit([box('a')]);
    writeOver.mockRejectedValueOnce(new Error('disk'));
    await expect(call('POST', '', { body })).rejects.toThrow('disk');
  });
});

describe('the paths', () => {
  it('lists on the item, and answers only its own paths and methods', async () => {
    const { handleCommentRoutes, call } = kit([box('a', [comment('c1')])]);
    const at = (method: string, path: string) =>
      handleCommentRoutes({
        env: { name: 'env' },
        request: new Request('https://x.test/', { method }),
        url: new URL('https://x.test/'),
        segments: path.split('/'),
        token: null,
        accountEmail: null,
        resolveOwner: () => OWNER,
      });
    expect(await (await at('GET', '/api/D/comments'))!.json()).toEqual({ threads: [] });
    expect((await at('POST', '/api/D/comments'))!.status).toBe(405);
    expect(await at('GET', '/api/D/tabs/t1/other')).toBeNull();
    expect(await at('GET', '/api/D/other/t1/comments')).toBeNull();
    // Nothing waits here, and the write still lands.
    expect((await at('DELETE', '/api/D/tabs/t1/comments/c1'))!.status).toBe(403);
    for (const [method, rest] of [
      ['GET', ''],
      ['GET', '/c1'],
      ['POST', '/c1/other'],
      ['POST', '/c1/reply/more'],
    ] as const)
      expect(await call(method, rest)).toBeNull();
    for (const verb of ['reply', 'resolve', 'reopen', 'react'])
      expect((await call('GET', `/c1/${verb}`))!.status, verb).toBe(405);
  });
});
