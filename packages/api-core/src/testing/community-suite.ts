import { describe, expect, it, vi } from 'vitest';
import type { Bound } from './bindings';
import { AUTHOR, type CommunityKit } from './community-kit';
import { communitySpacesSuite } from './community-spaces-suite';

/** A browser's anonymous Community key. */
const KEY = '3f2b8c1e-9a4d-4e7f-8b21-0c5d6e7f8a9b';

// An item's Community post, over `communityKit`: the owner's publish guards and Edit Listing, My Shares, the item's
// check that keeps the service in step with where it stands at the index, the off switch, and how a community link
// behaves on the share resolve, the item read, the drawing the item gives liveworkspace's previews and the copy route.
export function describeCommunity(
  kit: CommunityKit<{ COMMUNITY_KEY?: string; COMMUNITY_ENABLED?: string }>,
  f: {
    /** The product, as its site's address has it. */
    app: string;
    /** A category of another app's. */
    strangeCategory: string;
    /** Whether a post shows the first page alone, so what is off it is nothing to show. */
    pages: boolean;
    /** Whether publishing reads the first tab, or goes by its stored element count. */
    readsFirstTab: boolean;
    /** Whether resolving a link answers the item whole, or its id and name. */
    sharesWhole: boolean;
    /** Whether the item keeps a component library. */
    components: boolean;
    /** The renderer's stand-in, where the room tells it to draw for a Community visitor: its card picture is drawn from
     *  the redacted item. */
    drawItem: ((...args: never[]) => unknown) | null;
    /** The route that draws a tab for its Editors, where there is one. */
    tabRender: Bound<[ctx: unknown], Promise<Response | null>> | null;
  },
): void {
  const { item, store, noun, body, index, indexDoors, spaces, ask, now } = kit;
  const { owner, community, publish, gallery, check, hideOnService, count, visitor, share } = kit;
  const { drawnFor, setFirstTab, makeTestRouteContext, handleItems, handleCommunity } = kit;
  const { handleCommunityOwnerRoutes, handleCapabilities } = kit;
  const {
    app,
    strangeCategory,
    pages,
    readsFirstTab,
    sharesWhole,
    components,
    drawItem,
    tabRender,
  } = f;

  describe('owner routes', () => {
    it('publishes, reads back, edits the listing and removes', async () => {
      const post = await publish();
      expect(await gallery()).toEqual([post.id]);
      expect(
        count(`SELECT COUNT(*) AS n FROM test_share_links WHERE code = '${post.shareCode}'`),
      ).toBe(1);
      expect(index.public.has(post.shareCode)).toBe(true);
      const read = await (await community('GET')).json();
      expect(read).toMatchObject({
        post: {
          id: post.id,
          title: body.title,
          category: body.category,
          tags: [body.tags[0]!.toLowerCase()],
          state: 'listed',
          author: { name: 'Ada', color: '#f97316' },
        },
      });
      expect(JSON.stringify(read)).not.toContain(AUTHOR);
      expect(JSON.stringify(read)).not.toContain('"own"');

      const edited = await community('PUT', { body: { ...body, title: 'Renamed' } });
      expect(edited.status).toBe(200);
      expect((await edited.json<{ post: { id: string; title: string } }>()).post).toMatchObject({
        id: post.id,
        title: 'Renamed',
      });
      // The link's doors show the new title too.
      expect(now.db.sql.prepare('SELECT title FROM community_post').get()).toEqual({
        title: 'Renamed',
      });

      expect((await community('DELETE')).status).toBe(204);
      expect(await (await community('GET')).json()).toMatchObject({ post: null });
      expect((await community('DELETE')).status).toBe(404);
      expect(await gallery()).toEqual([]);
      expect(count('SELECT COUNT(*) AS n FROM test_share_links')).toBe(0);
      expect(count('SELECT COUNT(*) AS n FROM community_post')).toBe(0);
    });

    it('refuses a guest, a password, bad input and an item with nothing to show, leaving no link behind', async () => {
      const guest = makeTestRouteContext('PUT', `/api/${item}s/d1/community`, {
        env: now.env,
        owner: AUTHOR,
        body,
      });
      expect(await (await handleItems(guest)).json()).toEqual({ error: 'sign_in_required' });

      index.password.add('d1');
      const pw = await community('PUT', { body });
      expect([pw.status, await pw.json()]).toEqual([409, { error: 'share_password_set' }]);
      index.password.delete('d1');

      // Another app's category is not one of its own.
      const bad = await community('PUT', { body: { ...body, category: strangeCategory } });
      expect([bad.status, await bad.json()]).toEqual([400, { error: 'invalid_category' }]);

      setFirstTab('d1', 0);
      const empty = await community('PUT', { body });
      expect([empty.status, await empty.json()]).toEqual([409, { error: 'empty_document' }]);
      if (pages) {
        // Something only off the first page is still nothing on the post's card.
        setFirstTab('d1', 1, 5000);
        const offPage = await community('PUT', { body });
        expect([offPage.status, await offPage.json()]).toEqual([409, { error: 'empty_document' }]);
      }
      expect(count('SELECT COUNT(*) AS n FROM test_share_links')).toBe(0);
    });

    it('passes on the per-author cap from the service', async () => {
      now.service.sql
        .exec(`INSERT INTO posts (id, app, document, share_code, owner, author_name, author_color, title,
      description, category, search_text, published_at, updated_at)
      SELECT 'p' || value, '${app}.app', 'x' || value, 'c' || value, '${AUTHOR}', 'Ada', '#000000', 'T', 'D',
             'other', 't', 1, 1
        FROM json_each('[${Array.from({ length: 50 }, (_, i) => i).join(',')}]')`);
      const res = await community('PUT', { body });
      expect([res.status, await res.json()]).toEqual([409, { error: 'post_limit' }]);
      expect(count('SELECT COUNT(*) AS n FROM test_share_links')).toBe(0);
    });

    if (readsFirstTab) {
      it('refuses a first tab that does not parse, or has no tab at all', async () => {
        now.db.sql.prepare("UPDATE tabs SET data = '{', rev = rev + 1 WHERE id = 'tab-d1'").run();
        expect((await community('PUT', { body })).status).toBe(409);
        now.db.sql.prepare(`DELETE FROM ${store}_tabs WHERE ${store}_id = 'd1'`).run();
        expect((await community('PUT', { body })).status).toBe(409);
      });
    }

    // Someone without the item's grant learns nothing of it, a post included: 404, as any door of a item that
    // isn't theirs answers.
    it('is not someone else’s to publish', async () => {
      const res = await community('PUT', { body, clerk: 'user_other' });
      expect(res.status).toBe(404);
      expect(count('SELECT COUNT(*) AS n FROM test_share_links')).toBe(0);
    });

    it('ignores other paths', async () => {
      expect(
        await handleCommunityOwnerRoutes(owner('POST', `/api/${item}s/d1/community`)),
      ).toBeNull();
      expect(await handleCommunityOwnerRoutes(owner('GET', `/api/${item}s/d1/share`))).toBeNull();
    });

    it('has no Community without the service key, and says so', async () => {
      now.env.COMMUNITY_KEY = undefined;
      expect((await community('GET')).status).toBe(404);
      const capabilities = await handleCapabilities(
        makeTestRouteContext('GET', '/api/capabilities', { env: now.env }),
      );
      expect(await capabilities.json()).toMatchObject({ communityEnabled: false });
    });
  });

  describe('My Shares', () => {
    const mine = (clerk: string | null) =>
      handleCommunity(
        makeTestRouteContext('GET', '/api/community/mine', {
          env: now.env,
          accountUserId: clerk,
          headers: { 'X-Community-Key': KEY },
        }),
      );
    type Mine = {
      posts: { id: string; state: string; documentId: string; liked: boolean }[];
      totals: { posts: number; likes: number; copies: number };
    };

    it('lists the signed-in author’s posts from the service, hidden ones included, with the browser’s hearts', async () => {
      const post = await publish();
      await now.service.read(`/posts/${post.id}/like`, {
        method: 'PUT',
        headers: {
          'X-Community-Key': KEY,
          Origin: `https://www.${app}.app`,
        },
      });

      expect((await mine(null)).status).toBe(401);
      const res = await mine(AUTHOR);
      expect(res.status).toBe(200);
      expect(res.headers.get('Cache-Control')).toBe('private, no-store');
      const listed = await res.json<Mine>();
      expect(listed.posts.map((p) => [p.id, p.state, p.documentId, p.liked])).toEqual([
        [post.id, 'listed', 'd1', true],
      ]);
      expect(listed.totals).toEqual({ posts: 1, likes: 1, copies: 0 });

      await hideOnService(post.id);
      const hidden = await (await mine(AUTHOR)).json<Mine>();
      expect(hidden.posts.map((p) => [p.id, p.state])).toEqual([[post.id, 'hidden']]);
      expect(await (await mine('user_x')).json()).toMatchObject({ posts: [] });
    });

    it('is the only Community read this api answers', async () => {
      for (const path of [
        '/api/community/posts',
        '/api/community/featured',
        '/api/community/facets',
      ]) {
        const res = await handleCommunity(makeTestRouteContext('GET', path, { env: now.env }));
        expect(res.status, path).toBe(404);
      }
    });
  });

  describe('keeping in step', () => {
    it(`carries the post's state on the owner's read of the ${item}, for the header badge`, async () => {
      const stateOf = async () =>
        (
          await (
            await handleItems(owner('GET', `/api/${item}s/d1`))
          ).json<Record<string, { communityState: string | null }>>()
        )[item]!.communityState;
      expect(await stateOf()).toBeNull();
      const post = await publish();
      expect(await stateOf()).toBe('listed');
      await hideOnService(post.id);
      expect(await stateOf()).toBe('hidden');
    });

    // liveworkspace community.md "What lives where": the Trash removes the post, and restoring never republishes it.
    it(`removes a trashed ${item}’s post, and does not bring it back on restore`, async () => {
      const post = await publish();
      index.trashed.add('d1');
      await check();
      expect(await gallery()).toEqual([]);
      expect(now.service.sql.prepare('SELECT COUNT(*) AS n FROM posts').get()).toEqual({ n: 0 });
      // The room withdrew it: its row and its community link are gone, so the old link reopens nothing.
      expect(count('SELECT COUNT(*) AS n FROM community_post')).toBe(0);
      expect(
        count(`SELECT COUNT(*) AS n FROM test_share_links WHERE code = '${post.shareCode}'`),
      ).toBe(0);
      index.trashed.delete('d1');
      await check();
      expect(await gallery()).toEqual([]);
    });

    it(`closes a post whose ${item} took a password, keeping it in My Shares`, async () => {
      const post = await publish();
      index.password.add('d1');
      await check();
      expect(await gallery()).toEqual([]);
      index.password.delete('d1');
      await check();
      expect(await gallery()).toEqual([post.id]);
    });

    it(`deletes the post of an item whose link is gone, and forgets it`, async () => {
      await publish();
      now.db.sql.prepare('DELETE FROM test_share_links').run();
      await check();
      expect(now.service.sql.prepare('SELECT COUNT(*) AS n FROM posts').get()).toEqual({ n: 0 });
      expect(count('SELECT COUNT(*) AS n FROM community_post')).toBe(0);
    });

    it('sends nothing when nothing changed', async () => {
      await publish();
      const working = fetch;
      const spy = vi.fn(working);
      vi.stubGlobal('fetch', spy);
      await check();
      expect(spy.mock.calls.map(([input]) => new Request(input).url)).not.toContainEqual(
        expect.stringContaining('/sync'),
      );
    });

    it('keeps what failed to send for the next check', async () => {
      await publish();
      index.trashed.add('d1');
      const working = fetch;
      vi.stubGlobal('fetch', async () => new Response('down', { status: 503 }));
      await expect(check()).rejects.toThrow();
      expect(now.db.sql.prepare('SELECT sent_state FROM community_post').get()).toEqual({
        sent_state: 'listed',
      });
      vi.stubGlobal('fetch', working);
      await check();
      expect(await gallery()).toEqual([]);
      // Sent at last: the service removed the post, and the room withdrew its own.
      expect(count('SELECT COUNT(*) AS n FROM community_post')).toBe(0);
    });
  });

  describe('a hidden post', () => {
    it('is final: its author sees it, but can neither edit nor remove it', async () => {
      const post = await publish();
      await hideOnService(post.id);
      const read = await community('GET');
      expect(await read.json()).toMatchObject({ post: { id: post.id, state: 'hidden' } });
      const edit = await community('PUT', { body: { ...body, title: 'Something else' } });
      expect(edit.status).toBe(409);
      expect(await edit.json()).toEqual({ error: 'post_hidden' });
      const remove = await community('DELETE');
      expect(remove.status).toBe(409);
      expect(now.service.sql.prepare('SELECT state, title FROM posts').get()).toEqual({
        state: 'hidden',
        title: body.title,
      });
    });
  });

  describe('the community link', () => {
    it('resolves read-only with the post, and stops resolving once the check hears it was hidden', async () => {
      const post = await publish();
      expect(await (await share(post.shareCode)).json()).toMatchObject({
        role: 'view',
        tabId: null,
        community: { postId: post.id, author: { name: 'Ada', color: '#f97316', picture: null } },
      });
      expect(await drawnFor(post.shareCode)).toBe('ok');
      if (drawItem)
        expect((vi.mocked(drawItem).mock.calls.at(-1) as unknown[])[3]).toMatchObject({
          community: true,
        });
      await hideOnService(post.id);
      expect((await share(post.shareCode)).status).toBe(404);
      expect(await drawnFor(post.shareCode)).toBe('not_found');
    });

    it("stops drawing a hidden post's image", async () => {
      const post = await publish();
      expect(await drawnFor(post.shareCode)).toBe('ok');
      await hideOnService(post.id);
      expect(await drawnFor(post.shareCode)).toBe('not_found');
    });

    // Its drawing behind a share password is refused by the index before liveworkspace's previews ask the item
    // (liveworkspace/docs/specs/006-media/previews.md "Who may see one").
    it('answers a closed link with 404 alone, not trashed', async () => {
      const post = await publish();
      index.trashed.add('d1');
      await check();
      expect((await share(post.shareCode)).status).toBe(404);
    });

    // The post's link is a public link at the index: a item that later took a share password closes it (404), so a
    // Community visitor never meets a password prompt.
    it('answers a closed link behind a share password with 404 alone, not a password prompt', async () => {
      const post = await publish();
      index.password.add('d1');
      const res = await share(post.shareCode);
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'not_found' });
      // An ordinary link to the same item still asks for the password.
      const own = (
        await indexDoors(now.env, {
          kind: 'delegate',
          personId: AUTHOR,
          teams: [],
        })!.createShareLink('d1', { level: 'view' })
      ).link as { code: string };
      expect((await share(own.code)).status).toBe(401);
    });

    it(`reads the ${item} with nobody named, and refuses the live room`, async () => {
      const res = await community('PUT', { body: { ...body, anonymous: true } });
      const { shareCode } = (await res.json<{ post: { shareCode: string } }>()).post;
      const resolved = await (
        await share(shareCode)
      ).json<{
        community: { author: { name: string } };
      }>();
      expect(resolved.community.author.name).toBe('Anonymous');
      const read = await visitor('GET', `/api/${item}s/d1`, shareCode);
      expect(read.status).toBe(200);
      expect((await read.json<Record<string, Record<string, unknown>>>())[item]!).toMatchObject({
        ownerId: '',
        communityState: null,
        ownerName: null,
        ownerColor: null,
        folderId: null,
        source: null,
      });
      const ticket = await visitor('POST', `/api/${item}s/d1/room-ticket`, shareCode);
      expect([ticket.status, await ticket.json()]).toEqual([403, { error: 'community_link' }]);
    });

    it('counts a copy taken through it once per person, and names the copy after the post', async () => {
      const post = await publish();
      const copy = () => visitor('POST', `/api/${item}s/d1/copy`, post.shareCode, { body: {} });
      const first = await copy();
      expect(first.status).toBe(201);
      expect((await first.json<Record<string, { name: string }>>())[item]!.name).toBe(body.title);
      await copy();
      await vi.waitFor(() =>
        expect(now.service.sql.prepare('SELECT copy_count FROM posts').get()).toEqual({
          copy_count: 1,
        }),
      );
      // The service never holds the guest's id, which is its credential.
      expect(JSON.stringify(now.service.sql.prepare('SELECT * FROM copies').all())).not.toContain(
        'guest-visitor',
      );
    });

    if (components) {
      it("names nobody on a component's open edit session or a Participant's sticky", async () => {
        const res = await community('PUT', { body });
        const { shareCode } = (await res.json<{ post: { shareCode: string } }>()).post;
        const elements = [
          { id: 'e0', type: 'shape', shape: 'rectangle', x: -20, y: -20, width: 40, height: 40 },
          { id: 'i1', type: 'instance', componentId: 'c1', x: 0, y: 0, width: 40, height: 40 },
          { id: 's1', type: 'sticky', x: 0, y: 0, width: 80, height: 80, addedBy: 'adder-of-jo' },
        ];
        Object.assign(elements[1]!, { componentEditBy: AUTHOR });
        now.db.sql
          .prepare("UPDATE tabs SET data = ?, element_count = 3, rev = rev + 1 WHERE id = 'tab-d1'")
          .run(JSON.stringify({ elements }));
        const read = await visitor('GET', `/api/${item}s/d1/tabs/tab-d1`, shareCode);
        expect(read.status).toBe(200);
        const text = await read.text();
        expect(text).toContain('"componentEditBy":"someone"');
        for (const secret of [AUTHOR, 'adder-of-jo']) expect(text).not.toContain(secret);
      });
    }
  });

  // docs/specs/025-community/community.md "Turning the Community off".
  describe('switched off', () => {
    it('closes the owner routes and every link, reports it, and deletes nothing', async () => {
      const post = await publish();
      now.env.COMMUNITY_ENABLED = 'false';
      const capabilities = await handleCapabilities(
        makeTestRouteContext('GET', '/api/capabilities', { env: now.env }),
      );
      expect(await capabilities.json()).toMatchObject({ communityEnabled: false });
      expect((await community('GET')).status).toBe(404);
      expect((await share(post.shareCode)).status).toBe(404);
      expect(await drawnFor(post.shareCode)).toBe('not_found');
      expect(count('SELECT COUNT(*) AS n FROM community_post')).toBe(1);

      now.env.COMMUNITY_ENABLED = undefined;
      expect((await share(post.shareCode)).status).toBe(200);
    });
  });

  describe('what a community link reveals', () => {
    it('sends the service nothing of an anonymous author it would show', async () => {
      const res = await community('PUT', { body: { ...body, anonymous: true } });
      expect(res.status).toBe(201);
      const text = await (await now.service.read('/posts')).text();
      expect(text).not.toContain(AUTHOR);
      // The name as a JSON value: a random post id may hold the letters "Ada" by chance.
      expect(text).not.toContain('"Ada"');
      expect(text).not.toContain('#f97316');
      expect(text).not.toContain('"d1"');
    });

    if (sharesWhole) {
      it(`names nobody: not the owner's name or colour, nor where the ${item} sits`, async () => {
        const post = await (
          await community('PUT', { body: { ...body, anonymous: true } })
        ).json<{ post: { shareCode: string } }>();
        const resolved = await (
          await share(post.post.shareCode)
        ).json<{
          [noun: string]: Record<string, unknown>;
          community: { author: { name: string } };
        }>();
        expect(resolved.community.author.name).toBe('Anonymous');
        expect(resolved[item]).toMatchObject({ ownerName: null, ownerColor: null, ownerId: '' });
        const read = await (
          await visitor('GET', `/api/${item}s/d1`, post.post.shareCode)
        ).json<Record<string, Record<string, unknown>>>();
        expect(read[item]).toMatchObject({
          ownerName: null,
          ownerColor: null,
          folderId: null,
          source: null,
        });
      });
    }

    it('counts no comment threads in the overview a Community visitor reads', async () => {
      const post = await publish();
      const tab = JSON.stringify({
        elements: [
          {
            id: 'c1',
            type: 'shape',
            shape: 'comment-pin',
            commentThread: {
              comments: [{ id: 'm1', text: 'secret', authorId: AUTHOR, authorName: 'Ada' }],
            },
          },
        ],
      });
      now.db.sql
        .prepare("UPDATE tabs SET data = ?, element_count = 1, rev = rev + 1 WHERE id = 'tab-d1'")
        .run(tab);
      const overview = await (
        await visitor('GET', `/api/${item}s/d1?view=overview`, post.shareCode)
      ).text();
      expect(overview).not.toContain('threads');
    });

    if (tabRender) {
      it('draws nothing through render.svg: that drawing is unredacted, so it never opts in', async () => {
        const { shareCode } = await publish();
        const res = await visitor('GET', `/api/${item}s/d1/tabs/tab-d1/render.svg`, shareCode);
        expect(res.status).toBe(403);
        const own = (await tabRender(owner('GET', `/api/${item}s/d1/tabs/tab-d1/render.svg`)))!;
        expect(own.status).toBe(200);
      });
    }
  });

  communitySpacesSuite({
    noun,
    owner: AUTHOR,
    itemId: 'd1',
    spaces,
    away: index.trashed,
    sql: () => now.db.sql,
    service: () => now.service.sql,
    table: store,
    input: body,
    ask: (method, who, input) => {
      ask(who.id);
      return handleItems(
        makeTestRouteContext(method, `/api/${item}s/d1/community`, {
          env: now.env,
          owner: who.id,
          accountUserId: who.account === false ? null : who.id,
          teams: (who.teams ?? []).map((id) => ({ id, name: id, role: 'member' as const })),
          headers: who.code ? { 'X-Share-Code': who.code } : {},
          body: method === 'PUT' ? input : undefined,
        }),
      );
    },
    removeMine: (who, postId, sent = {}) =>
      handleCommunity(
        makeTestRouteContext('DELETE', `/api/community/mine/${postId}${sent.query ?? ''}`, {
          env: now.env,
          owner: who.id,
          accountUserId: who.account === false ? null : who.id,
          headers: sent.headers,
        }),
      ),
    check,
    gallery,
    open: async (code) => (await share(code)).status,
  });
}
