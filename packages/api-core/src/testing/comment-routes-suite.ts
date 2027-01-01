import { sentJson } from '@liveworkspace/vitest-config/sent-request';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Bound, ItemNoun, SqliteD1, TestElement, TestEnv, TestRouteOptions } from './bindings';

type Comment = {
  id: string;
  text: string;
  createdAt: number;
  authorName: string;
  authorColor: string;
  authorId?: string;
  tokenId?: string;
  ai?: true;
  editedAt?: number;
  roomCredited?: true;
};
type CommentsResponse = {
  threads: {
    tabId: string;
    tabName: string;
    elementId: string;
    ref: string;
    label: string;
    resolved: boolean;
    comments: Comment[];
  }[];
};

// The comment endpoints (each product's docs/specs/024-agents/agent-presence.md "Comments", blueprint "REST"): add,
// delete-own, reply, resolve and reopen through the tab's revision, relayed without author or token ids; the listing
// across the item with refs and labels. The product seeds item `d1` (tabs t1 and t2, the links VIEW, TAB2 and LOOK, and
// OWNER's profile) before each test.
export function describeCommentRoutes(
  f: ItemNoun & {
    db: {
      getTab: Bound<
        [env: TestEnv, itemId: string, tabId: string],
        Promise<{ rev: number; elements: { id: string }[] } | null>
      >;
      upsertTabAtRev: Bound<never[], unknown>;
    };
    makeTestRouteContext: Bound<[method: string, path: string, opts?: TestRouteOptions], object>;
    handleItems: Bound<[ctx: unknown], Promise<Response>>;
    /** The item's owner, as the product stores one. */
    OWNER: string;
    /** The store the product seeded for this test. */
    sql: () => SqliteD1;
    /** The env's room binding (`DOCUMENT_ROOM`). */
    room: string;
    /** What every write is answered, in a product with no comments. */
    gone?: { status: number; code: string };
    /** Where a new comment goes when a thread sits on a cell, so the product tests the rest of that itself. */
    onCells?: { cell: string; host: Record<string, unknown> };
    /** Gives a person a stored profile. Every product that takes comments has it. */
    setProfile?: (owner: string, name: string, color: string) => void;
  },
): void {
  const { item, db, makeTestRouteContext, handleItems, OWNER, sql, room, gone } = f;
  const { onCells, setProfile } = f;
  describe('comment routes', () => {
    let pending: Promise<unknown>[];

    const shape = (id: string, extra: Record<string, unknown> = {}): TestElement => ({
      id,
      type: 'shape',
      shape: 'square',
      x: 0,
      y: 0,
      width: 100,
      height: 60,
      label: id.toUpperCase(),
      ...extra,
    });
    const comment = (id: string, extra: Partial<Comment> = {}): Comment => ({
      id,
      text: `text ${id}`,
      createdAt: 1,
      authorName: 'Priya',
      authorColor: '#000',
      authorId: 'priya',
      ...extra,
    });

    function seed(t1: TestElement[], t2: TestElement[] = []) {
      sql()
        .sql.prepare('UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = ?')
        .run(JSON.stringify({ elements: t1 }), 't1');
      sql()
        .sql.prepare('UPDATE tabs SET data = ?, rev = rev + 1 WHERE id = ?')
        .run(JSON.stringify({ elements: t2 }), 't2');
    }

    type Call = {
      method?: string;
      path: string;
      body?: unknown;
      owner?: string | null;
      code?: string;
      token?: string;
      /** The item, when not `d1`. */
      of?: string;
    };

    function call({ method = 'POST', path, body, owner = OWNER, code, token, of = 'd1' }: Call) {
      return handleItems(
        makeTestRouteContext(method, `/api/${item}s/${of}${path}`, {
          env: sql().env,
          owner,
          ...(code ? { headers: { 'X-Share-Code': code } } : {}),
          ...(token ? { token: { id: token } } : {}),
          ...(body === undefined ? {} : { body }),
          waitUntil: (p) => void pending.push(p),
        }),
      );
    }

    const stored = async (tabId = 't1') => (await db.getTab(sql().env, 'd1', tabId))!;
    const threadOf = async (elementId: string, tabId = 't1') =>
      (
        (await stored(tabId)).elements.find((e) => e.id === elementId) as {
          commentThread?: { resolved: boolean; comments: Comment[] };
        }
      ).commentThread;

    beforeEach(() => {
      pending = [];
    });

    afterEach(() => vi.restoreAllMocks());

    if (!gone && !onCells) {
      describe('add', () => {
        it('stamps the author and, for an agent, the token, and bumps the revision', async () => {
          seed([shape('a')]);
          const before = (await stored()).rev;
          const res = await call({
            path: '/tabs/t1/comments',
            body: { elementId: 'a', text: '  hello  ' },
            token: 'tok_1',
          });
          expect(res.status).toBe(201);
          const { comment: posted } = await res.json<{ comment: Comment }>();
          expect(posted).toMatchObject({
            text: 'hello',
            authorName: 'Webber',
            authorColor: '#3b82f6',
            authorId: OWNER,
            tokenId: 'tok_1',
          });
          expect((await stored()).rev).toBe(before + 1);
          expect((await threadOf('a'))!.comments[0]).toMatchObject({
            id: posted.id,
            tokenId: 'tok_1',
          });
        });

        it('refuses a missing element, an arrow, empty or long text, and a body that is not an object', async () => {
          seed([shape('a'), { id: 'ar', type: 'arrow' }]);
          expect(
            (await call({ path: '/tabs/t1/comments', body: { elementId: 'zz', text: 'x' } }))
              .status,
          ).toBe(404);
          expect(
            (await call({ path: '/tabs/t1/comments', body: { elementId: 'ar', text: 'x' } }))
              .status,
          ).toBe(404);
          expect(
            (await call({ path: '/tabs/t1/comments', body: { elementId: 'a', text: '  ' } }))
              .status,
          ).toBe(400);
          expect(
            (
              await call({
                path: '/tabs/t1/comments',
                body: { elementId: 'a', text: 'x'.repeat(2001) },
              })
            ).status,
          ).toBe(400);
          expect((await call({ path: '/tabs/t1/comments', body: { text: 'x' } })).status).toBe(400);
          expect((await call({ path: '/tabs/t1/comments', body: [1] })).status).toBe(400);
          expect(
            (await call({ path: '/tabs/t9/comments', body: { elementId: 'a', text: 'x' } })).status,
          ).toBe(404);
        });

        // docs/specs/013-workspace/share-roles.md: commenting is a Participant's; a Viewer only looks.
        it('lets a Participant link comment, refuses a view link, and keeps a tab-scoped link to its tab', async () => {
          seed([shape('a')], [shape('b')]);
          expect(
            (
              await call({
                path: '/tabs/t1/comments',
                body: { elementId: 'a', text: 'x' },
                owner: 'looker',
                code: 'LOOK',
              })
            ).status,
          ).toBe(403);
          expect(
            (
              await call({
                path: '/tabs/t1/comments',
                body: { elementId: 'a', text: 'x' },
                owner: 'guest',
                code: 'VIEW',
              })
            ).status,
          ).toBe(201);
          expect(
            (
              await call({
                path: '/tabs/t1/comments',
                body: { elementId: 'a', text: 'x' },
                owner: 'guest',
                code: 'TAB2',
              })
            ).status,
          ).toBe(404);
          expect(
            (
              await call({
                path: '/tabs/t1/comments',
                body: { elementId: 'a', text: 'x' },
                owner: 'stranger',
              })
            ).status,
          ).toBe(403);
        });
      });
    }

    if (!gone) {
      describe('whom every write refuses first', () => {
        const place = onCells ? { cell: onCells.cell } : {};
        const WRITES = [
          ['an add', 'POST', '', { elementId: 'a', text: 'x', ...place }],
          ['a delete', 'DELETE', '/c1', undefined],
          ['a reply', 'POST', '/c1/reply', { text: 'x' }],
          ['a resolve', 'POST', '/c1/resolve', undefined],
        ] as const;

        it.each(WRITES)(
          'refuses %s from nobody at all, and on an item that is not there',
          async (_what, method, rest, body) => {
            const thread = { resolved: false, comments: [comment('c1', { authorId: OWNER })] };
            seed([shape('a', { ...onCells?.host, commentThread: thread })]);
            const before = await stored();
            const write = { method, path: `/tabs/t1/comments${rest}`, body };
            const nobody = await call({ ...write, owner: null, code: 'VIEW' });
            expect(nobody.status).toBe(400);
            expect((await call({ ...write, of: 'd9' })).status).toBe(404);
            expect(await stored()).toEqual(before);
          },
        );
      });

      describe('what the room hears of a comment', () => {
        it('tells it an add and a reply without who wrote them by id, or the token they came by', async () => {
          const heard: unknown[] = [];
          Reflect.set(sql().env as object, room, {
            idFromName: (name: string) => name,
            get: () => ({
              fetch: async (_url: string, init?: RequestInit) => {
                heard.push(init?.body ? sentJson(init) : null);
                return new Response(null, { status: 204 });
              },
            }),
          });
          seed([shape('a', onCells?.host)]);
          const add = await call({
            path: '/tabs/t1/comments',
            body: { elementId: 'a', text: 'first', ...(onCells ? { cell: onCells.cell } : {}) },
            token: 'tok_secret',
          });
          const { comment: posted } = await add.json<{ comment: Comment }>();
          expect(posted).toMatchObject({ authorId: OWNER, tokenId: 'tok_secret' });
          const path = `/tabs/t1/comments/${posted.id}/reply`;
          expect((await call({ path, body: { text: 'second' } })).status).toBe(201);
          await Promise.all(pending);
          const deltas = heard
            .map((body) => JSON.stringify(body))
            .filter((op) => /comment-add/.test(op));
          expect(deltas).toHaveLength(2);
          expect(deltas[0]).toContain('first');
          expect(deltas[1]).toContain('second');
          for (const delta of deltas) expect(delta).not.toMatch(/authorId|tokenId|tok_secret/);
        });
      });

      describe('who a comment is by', () => {
        const GUEST = 'guest_00000000-0000-4000-8000-0000000000b1';

        // The spec's "Comments": a missing name or one of only spaces is no name.
        it.each([
          ['no name', ''],
          ['a name of only spaces', '   '],
        ])('signs a comment and a reply by someone with %s as Anonymous', async (_what, name) => {
          setProfile!(GUEST, name, '#3b82f6');
          seed([shape('a', onCells?.host)]);
          const as = { owner: GUEST, code: 'VIEW' };
          const add = await call({
            path: '/tabs/t1/comments',
            body: { elementId: 'a', text: 'x', ...(onCells ? { cell: onCells.cell } : {}) },
            ...as,
          });
          expect(add.status).toBe(201);
          const { comment: posted } = await add.json<{ comment: Comment }>();
          expect(posted.authorName).toBe('Anonymous');
          const reply = await call({
            path: `/tabs/t1/comments/${posted.id}/reply`,
            body: { text: 'y' },
            ...as,
          });
          expect(reply.status).toBe(201);
          expect((await reply.json<{ comment: Comment }>()).comment.authorName).toBe('Anonymous');
        });
      });

      describe('reply, resolve and reopen', () => {
        if (!onCells) {
          it('replies on the thread holding a comment, and reopens a resolved one by replying', async () => {
            seed([shape('a', { commentThread: { resolved: true, comments: [comment('c1')] } })]);
            const res = await call({
              path: '/tabs/t1/comments/c1/reply',
              body: { text: 'agreed' },
            });
            expect(res.status).toBe(201);
            const thread = await threadOf('a');
            expect(thread!.comments.map((c) => c.text)).toEqual(['text c1', 'agreed']);
            expect(thread!.resolved).toBe(false);
            expect(
              (await call({ path: '/tabs/t1/comments/nope/reply', body: { text: 'x' } })).status,
            ).toBe(404);
            expect(
              (await call({ path: '/tabs/t1/comments/c1/reply', body: { text: '' } })).status,
            ).toBe(400);
            expect((await call({ path: '/tabs/t1/comments/c1/reply', body: 'x' })).status).toBe(
              400,
            );
          });
        }

        it('resolves and reopens, writing nothing when the thread is already so', async () => {
          seed([shape('a', { commentThread: { resolved: false, comments: [comment('c1')] } })]);
          expect((await call({ path: '/tabs/t1/comments/c1/resolve' })).status).toBe(204);
          expect((await threadOf('a'))!.resolved).toBe(true);
          const rev = (await stored()).rev;
          expect((await call({ path: '/tabs/t1/comments/c1/resolve' })).status).toBe(204);
          expect((await stored()).rev).toBe(rev);
          expect((await call({ path: '/tabs/t1/comments/c1/reopen' })).status).toBe(204);
          expect((await threadOf('a'))!.resolved).toBe(false);
          expect((await call({ path: '/tabs/t1/comments/nope/resolve' })).status).toBe(404);
          expect((await call({ method: 'GET', path: '/tabs/t1/comments/c1/resolve' })).status).toBe(
            405,
          );
        });
      });
    }

    // A thread at its cap (COMMENTS_MAX) and a resolved thread's reactions (comment-reactions.md "Reacting").
    if (!gone && !onCells) {
      describe('a full thread and a resolved one', () => {
        it('answers 409 thread_full to an add or a reply on a full thread, writing and emailing nothing', async () => {
          const full = Array.from({ length: 500 }, (_, i) => comment(`c${i}`));
          seed([shape('a', { commentThread: { resolved: false, comments: full } })]);
          const rev = (await stored()).rev;
          const add = await call({
            path: '/tabs/t1/comments',
            body: { elementId: 'a', text: 'more' },
          });
          expect(add.status).toBe(409);
          expect(await add.json()).toEqual({ error: 'thread_full' });
          const reply = await call({ path: '/tabs/t1/comments/c0/reply', body: { text: 'more' } });
          expect(reply.status).toBe(409);
          expect((await stored()).rev).toBe(rev);
          expect((await threadOf('a'))!.comments).toHaveLength(500);
          expect(pending).toEqual([]);
        });
      });
    }

    if (!gone) {
      describe('delete-own', () => {
        it('deletes the caller’s own comment only', async () => {
          seed([
            shape('a', {
              commentThread: {
                resolved: false,
                comments: [comment('c1', { authorId: OWNER }), comment('c2')],
              },
            }),
          ]);
          expect((await call({ method: 'DELETE', path: '/tabs/t1/comments/c2' })).status).toBe(403);
          expect((await call({ method: 'DELETE', path: '/tabs/t1/comments/c1' })).status).toBe(204);
          expect((await threadOf('a'))!.comments.map((c) => c.id)).toEqual(['c2']);
          expect((await call({ method: 'DELETE', path: '/tabs/t1/comments/c1' })).status).toBe(404);
        });
      });
    }

    // docs/specs/013-workspace/history.md: a tab deleted whole takes every comment's words with it,
    // from the item it left only; an item still holding the tab keeps its own events.
    if (!gone && !onCells) {
      describe('a lost race', () => {
        it('re-reads and repeats once, then answers 409 tab_busy', async () => {
          seed([shape('a')]);
          const write = vi.spyOn(db, 'upsertTabAtRev');
          const stale = Object.assign(new Error('tab_rev_stale'), { code: 'tab_rev_stale' });
          write.mockRejectedValueOnce(stale);
          expect(
            (await call({ path: '/tabs/t1/comments', body: { elementId: 'a', text: 'x' } })).status,
          ).toBe(201);
          write.mockRejectedValueOnce(stale).mockRejectedValueOnce(stale);
          const busy = await call({
            path: '/tabs/t1/comments',
            body: { elementId: 'a', text: 'x' },
          });
          expect(busy.status).toBe(409);
          expect(await busy.json()).toMatchObject({ error: 'tab_busy' });
        });
      });
    }

    describe('the thread listing', () => {
      beforeEach(() =>
        seed(
          [
            shape('a', {
              commentThread: {
                resolved: false,
                comments: [comment('c1', { authorId: OWNER, tokenId: 'tok_1' })],
              },
            }),
            shape('b', { commentThread: { resolved: true, comments: [comment('c2')] } }),
            shape('c', { commentThread: { resolved: false, comments: [] } }),
          ],
          [shape('d', { commentThread: { resolved: false, comments: [comment('c3')] } })],
        ),
      );

      const list = async (query = '', owner: string | null = OWNER, code?: string) => {
        const res = await call({
          method: 'GET',
          path: `/comments${query}`,
          owner,
          ...(code ? { code } : {}),
        });
        return {
          status: res.status,
          body: await res.json<CommentsResponse & { error?: string }>(),
        };
      };

      it('lists open threads across tabs in order, with refs, labels and the caller’s own ids only', async () => {
        const { status, body } = await list();
        expect(status).toBe(200);
        expect(body.threads.map((t) => [t.tabName, t.elementId, t.label])).toEqual([
          ['Main', 'a', 'A'],
          ['Detail', 'd', 'D'],
        ]);
        expect(body.threads[0]!.ref).toBeTypeOf('string');
        expect(body.threads[0]!.comments[0]).toMatchObject({ authorId: OWNER, tokenId: 'tok_1' });
        expect(body.threads[1]!.comments[0]).not.toHaveProperty('authorId');
      });

      it('filters by status and refuses one it does not know', async () => {
        expect((await list('?status=resolved')).body.threads.map((t) => t.elementId)).toEqual([
          'b',
        ]);
        expect((await list('?status=all')).body.threads.map((t) => t.elementId)).toEqual([
          'a',
          'b',
          'd',
        ]);
        expect(await list('?status=closed')).toMatchObject({
          status: 400,
          body: { error: 'invalid_status' },
        });
      });

      it('leaves out a tab whose body does not parse, and says so', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        sql().sql.exec(
          `UPDATE tabs SET data = '{"commentThread": broken', rev = rev + 1 WHERE id = 't2'`,
        );
        const { status, body } = await list();
        expect(status).toBe(200);
        expect(body.threads.map((t) => t.elementId)).toEqual(['a']);
        expect(warn.mock.calls[0]![0]).toBe('[comments] list skipped tab');
        expect(console.info).toHaveBeenCalledWith('[comments] listed', {
          [`${item}Id`]: 'd1',
          status: 'open',
          tabsRead: 1,
          threads: 1,
        });
      });

      it('logs each refusal once, with its route and code', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        await list('?status=closed');
        await call({ path: '/tabs/t1/comments/nope/resolve', token: 'tok_1' });
        expect(
          warn.mock.calls.filter((c) => c[0] === '[comments] refused').map((c): unknown => c[1]),
        ).toEqual([
          {
            [`${item}Id`]: 'd1',
            tabId: null,
            route: 'list',
            agent: false,
            status: 400,
            code: 'invalid_status',
          },
          {
            [`${item}Id`]: 'd1',
            tabId: 't1',
            route: 'resolve',
            agent: true,
            ...(gone ?? { status: 404, code: 'not_found' }),
          },
        ]);
      });

      it('keeps a tab-scoped link to its tab, hides others’ ids from a visitor, and refuses a stranger', async () => {
        expect((await list('', 'guest', 'TAB2')).body.threads.map((t) => t.elementId)).toEqual([
          'd',
        ]);
        const visitor = (await list('', 'guest', 'VIEW')).body.threads[0]!.comments[0]!;
        expect(visitor).not.toHaveProperty('authorId');
        expect(visitor).not.toHaveProperty('tokenId');
        expect((await list('', 'stranger')).status).toBe(403);
        expect((await call({ method: 'POST', path: '/comments' })).status).toBe(405);
      });

      it('answers a tab-scoped link whose tab has no comments with an empty list, not a refusal', async () => {
        seed(
          [shape('a', { commentThread: { resolved: false, comments: [comment('c1')] } })],
          [shape('d')],
        );
        const res = await list('?status=all', 'guest', 'TAB2');
        expect(res.status).toBe(200);
        expect(res.body.threads).toEqual([]);
        // The same answer when no other tab holds a comment: it says nothing of the tabs the link does not cover.
        seed([shape('a')], [shape('d')]);
        expect(await list('?status=all', 'guest', 'TAB2')).toEqual(res);
      });

      it('answers a tab-scoped link the same 404 for a tab it does not cover and for one that does not exist', async () => {
        const reach = async (tabId: string) => {
          const res = await call({
            path: `/tabs/${tabId}/comments/c1/resolve`,
            owner: 'guest',
            code: 'TAB2',
          });
          return { status: res.status, body: await res.text() };
        };
        const elsewhere = await reach('t1');
        expect(elsewhere.status).toBe(gone?.status ?? 404);
        expect(await reach('t9')).toEqual(elsewhere);
      });
    });

    // Agents' comments (docs/specs/024-agents/agent-presence.md "Comments", Work Tracker 875): a token's comment is marked
    // Generated by AI, its author edits and deletes their own, a token only the ones an agent wrote, and the share roles
    // gate every write (docs/specs/013-workspace/share-roles.md).
    if (!gone && !onCells) {
      describe('agents’ comments', () => {
        const ME = OWNER;
        const listed = async () =>
          (
            await (
              await call({ method: 'GET', path: '/comments?status=all' })
            ).json<{
              threads: { comments: { id: string; ai?: true; editedAt?: number }[] }[];
            }>()
          ).threads.flatMap((t) => t.comments);

        it('marks a token’s comment and reply Generated by AI, and a person’s not', async () => {
          seed([shape('a')]);
          const add = await call({
            path: '/tabs/t1/comments',
            body: { elementId: 'a', text: 'from the agent', ai: false },
            token: 'tok_1',
          });
          const agent = (await add.json<{ comment: Comment }>()).comment;
          expect(agent.ai).toBe(true);
          const person = await call({
            path: `/tabs/t1/comments/${agent.id}/reply`,
            body: { text: 'from a person', ai: true },
          });
          expect((await person.json<{ comment: Comment }>()).comment).not.toHaveProperty('ai');
          const reply = await call({
            path: `/tabs/t1/comments/${agent.id}/reply`,
            body: { text: 'agent again' },
            token: 'tok_1',
          });
          expect((await reply.json<{ comment: Comment }>()).comment.ai).toBe(true);
          expect((await threadOf('a'))!.comments.map((c) => c.ai ?? false)).toEqual([
            true,
            false,
            true,
          ]);
          expect((await listed()).map((c) => c.ai ?? false)).toEqual([true, false, true]);
        });

        it('edits the caller’s own comment, stamping editedAt and relaying it, and refuses anyone else’s', async () => {
          seed([
            shape('a', {
              commentThread: {
                resolved: false,
                comments: [comment('mine', { authorId: ME }), comment('theirs')],
              },
            }),
          ]);
          const rev = (await stored()).rev;
          const res = await call({
            method: 'PUT',
            path: '/tabs/t1/comments/mine',
            body: { text: ' new ' },
          });
          expect(res.status).toBe(200);
          expect((await res.json<{ comment: Comment }>()).comment).toMatchObject({ text: 'new' });
          const edited = (await threadOf('a'))!.comments[0]!;
          expect(edited).toMatchObject({ id: 'mine', text: 'new' });
          expect(edited.editedAt).toBeTypeOf('number');
          expect((await stored()).rev).toBe(rev + 1);
          expect(pending.length).toBeGreaterThan(0);
          expect((await listed())[0]!.editedAt).toBe(edited.editedAt);
          // The same words again write nothing.
          const again = await call({
            method: 'PUT',
            path: '/tabs/t1/comments/mine',
            body: { text: 'new' },
          });
          expect(again.status).toBe(200);
          expect((await stored()).rev).toBe(rev + 1);
          expect(
            (await call({ method: 'PUT', path: '/tabs/t1/comments/theirs', body: { text: 'x' } }))
              .status,
          ).toBe(403);
          expect(
            (await call({ method: 'PUT', path: '/tabs/t1/comments/nope', body: { text: 'x' } }))
              .status,
          ).toBe(404);
          expect(
            (await call({ method: 'PUT', path: '/tabs/t1/comments/mine', body: { text: ' ' } }))
              .status,
          ).toBe(400);
          expect(
            (
              await call({
                method: 'PUT',
                path: '/tabs/t1/comments/mine',
                body: { text: 'x'.repeat(5001) },
              })
            ).status,
          ).toBe(400);
          expect(
            (await call({ method: 'PUT', path: '/tabs/t1/comments/mine', body: 'x' })).status,
          ).toBe(400);
          // Up to the room's bound on a comment (5,000 characters), past the add route's 2,000: a long comment posted in
          // the room can still be edited.
          const long = 'y'.repeat(5000);
          const longEdit = await call({
            method: 'PUT',
            path: '/tabs/t1/comments/mine',
            body: { text: long },
          });
          expect(longEdit.status).toBe(200);
          expect((await threadOf('a'))!.comments[0]!.text).toBe(long);
        });

        it('refuses an edit of a claimed room-credited comment, and still lets its claimer delete it', async () => {
          seed([
            shape('a', {
              commentThread: {
                resolved: false,
                comments: [
                  comment('claimed', { authorId: ME, roomCredited: true, text: 'ship it' }),
                ],
              },
            }),
          ]);
          const res = await call({
            method: 'PUT',
            path: '/tabs/t1/comments/claimed',
            body: { text: 'do not ship' },
          });
          expect(res.status).toBe(403);
          expect(await res.json()).toMatchObject({ error: 'room_credited' });
          expect((await threadOf('a'))!.comments[0]!.text).toBe('ship it');
          expect((await call({ method: 'DELETE', path: '/tabs/t1/comments/claimed' })).status).toBe(
            204,
          );
        });

        it('lets a token edit and delete only the comments an agent wrote, never its person’s own', async () => {
          seed([
            shape('a', {
              commentThread: {
                resolved: false,
                comments: [
                  comment('byhand', { authorId: ME }),
                  comment('agent', { authorId: ME, ai: true }),
                ],
              },
            }),
          ]);
          const edit = (id: string) =>
            call({
              method: 'PUT',
              path: `/tabs/t1/comments/${id}`,
              body: { text: 'y' },
              token: 'tok_1',
            });
          const refused = await edit('byhand');
          expect(refused.status).toBe(403);
          expect(await refused.json()).toMatchObject({ error: 'not_ai_comment' });
          expect(
            (await call({ method: 'DELETE', path: '/tabs/t1/comments/byhand', token: 'tok_1' }))
              .status,
          ).toBe(403);
          expect((await edit('agent')).status).toBe(200);
          expect(
            (await call({ method: 'DELETE', path: '/tabs/t1/comments/agent', token: 'tok_1' }))
              .status,
          ).toBe(204);
          expect((await threadOf('a'))!.comments.map((c) => [c.id, c.text])).toEqual([
            ['byhand', 'text byhand'],
          ]);
        });

        it('refuses a Viewer’s grant every write, and lets a Participant’s token comment, resolve and reopen', async () => {
          seed([shape('a', { commentThread: { resolved: false, comments: [comment('c1')] } })]);
          const as = (code: string) => ({ owner: 'agent-person', code, token: 'tok_2' });
          expect(
            (
              await call({
                path: '/tabs/t1/comments',
                body: { elementId: 'a', text: 'x' },
                ...as('LOOK'),
              })
            ).status,
          ).toBe(403);
          expect((await call({ path: '/tabs/t1/comments/c1/resolve', ...as('LOOK') })).status).toBe(
            403,
          );
          expect(
            (await call({ path: '/tabs/t1/comments/c1/reply', body: { text: 'x' }, ...as('LOOK') }))
              .status,
          ).toBe(403);
          expect(
            (
              await call({
                method: 'PUT',
                path: '/tabs/t1/comments/c1',
                body: { text: 'x' },
                ...as('LOOK'),
              })
            ).status,
          ).toBe(403);
          expect(
            (await call({ method: 'DELETE', path: '/tabs/t1/comments/c1', ...as('LOOK') })).status,
          ).toBe(403);
          const posted = await call({
            path: '/tabs/t1/comments',
            body: { elementId: 'a', text: 'agent here' },
            ...as('VIEW'),
          });
          expect(posted.status).toBe(201);
          expect((await posted.json<{ comment: Comment }>()).comment.ai).toBe(true);
          expect((await call({ path: '/tabs/t1/comments/c1/resolve', ...as('VIEW') })).status).toBe(
            204,
          );
          expect((await threadOf('a'))!.resolved).toBe(true);
          expect((await call({ path: '/tabs/t1/comments/c1/reopen', ...as('VIEW') })).status).toBe(
            204,
          );
          expect((await threadOf('a'))!.resolved).toBe(false);
        });
      });
    }
  });
}
