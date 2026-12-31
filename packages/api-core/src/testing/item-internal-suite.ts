import { collabKeyFor, reactionPersonFor } from '@liveworkspace/api-kit/collab-key';
import { describe, expect, it, vi } from 'vitest';
import { OWNER, as, auth, count, type ItemStoreKit, type StoreRoom } from './item-store-kit';

// The doors only the index and the media service open (docs/specs/015-api/api.md "Internal").
export function describeItemInternal(
  kit: ItemStoreKit<StoreRoom>,
  f: {
    /** Whether a tab's versions, named ones too, are kept beside it with their authors. */
    keepsVersions: boolean;
    /** Whether the item remembers who visited a tab. */
    countsVisits: boolean;
    /** Whether it counts its readers (Reader Insights). */
    keepsReaders: boolean;
    /** Whether an exported thread's id names its tab, or its element alone. */
    threadsNameTab: boolean;
  },
): void {
  const { item, store, index, box, world, create } = kit;
  const { keepsVersions, countsVisits, keepsReaders, threadsNameTab } = f;

  describe('/api/internal/items (docs/specs/015-api/api.md "Internal")', () => {
    it('is a plain 404 without INDEX_KEY, and 401 for a wrong key', async () => {
      const off = world();
      expect((await off.send('DELETE', '/api/internal/items/A', undefined, auth)).status).toBe(404);
      const on = world({ INDEX_KEY: 'index-key' });
      const wrong = await on.send('DELETE', '/api/internal/items/A', undefined, {
        Authorization: 'Bearer nope',
      });
      expect(wrong.status).toBe(401);
      expect(on.calls).toEqual([]);
    });

    it(`copies a ${store}, or one tab of it, into a new ${store}`, async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A', [
        { id: 't1', name: 'One', elements: [box('a')] },
        { id: 't2', name: 'Two', elements: [box('b')] },
      ]);
      const all = await w.send('POST', '/api/internal/items/A/copy-to/C', {}, auth);
      expect(all.status).toBe(201);
      expect(count(w.items.get('C')!.db, 'tabs')).toBe(2);

      const one = await w.send('POST', '/api/internal/items/A/copy-to/D', { tabId: 't2' }, auth);
      expect(one.status).toBe(201);
      expect(w.items.get('D')!.db.prepare('SELECT name FROM tabs').all()).toEqual([
        { name: 'Two' },
      ]);

      const missing = await w.send(
        'POST',
        '/api/internal/items/A/copy-to/E',
        { tabId: 'nope' },
        auth,
      );
      expect(missing.status).toBe(404);
      const again = await w.send('POST', '/api/internal/items/A/copy-to/C', {}, auth);
      expect(again.status).toBe(409);
    });

    it("keeps other people's comment authors off a copy made by anyone but the owner", async () => {
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      const source = w.items.get('A')!.db;
      const { owner_id: owner } = source.prepare(`SELECT owner_id FROM ${store}`).get() as {
        owner_id: string;
      };
      const comment = (id: string, authorId: string) => ({
        id,
        text: 'hi',
        createdAt: 0,
        authorName: id,
        authorColor: '#000',
        authorId,
      });
      const thread = { comments: [comment('c1', owner), comment('c2', 'user_visitor')] };
      source
        .prepare('UPDATE tabs SET data = ?, rev = rev + 1')
        .run(JSON.stringify({ elements: [{ ...box('a'), commentThread: thread }] }));
      const authorsIn = (id: string) =>
        (
          JSON.parse(
            (w.items.get(id)!.db.prepare('SELECT data FROM tabs').get() as { data: string }).data,
          ) as { elements: { commentThread: { comments: { authorId?: string }[] } }[] }
        ).elements[0]!.commentThread.comments.map((c) => c.authorId ?? null);

      const visitor = await w.send(
        'POST',
        '/api/internal/items/A/copy-to/V',
        { by: 'user_visitor' },
        auth,
      );
      expect(visitor.status).toBe(201);
      expect(authorsIn('V')).toEqual([null, 'user_visitor']);

      const own = await w.send('POST', '/api/internal/items/A/copy-to/O', { by: owner }, auth);
      expect(own.status).toBe(201);
      expect(authorsIn('O')).toEqual([owner, 'user_visitor']);
    });

    // A workbench ticket or session on the item stays at liveworkspace (liveworkspace/docs/specs/011-workbench/workbench.md) until it
    // expires or is swept, reaching nothing: the index grants nothing on an item that is gone.
    // Work Tracker #671: Make a Copy opened the copy as Untitled while the Explorer listed "<name> (copy)".
    it('starts a copy with the title the index gave it, and as Untitled from an index that names none', async () => {
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      const named = await w.send(
        'POST',
        '/api/internal/items/A/copy-to/C',
        { title: ' A (copy) ' },
        auth,
      );
      expect(named.status).toBe(201);
      const nameOf = async (id: string) =>
        (
          await (
            await w.send('GET', `/api/${item}s/${id}`)
          ).json<Record<string, { name: string }>>()
        )[item]!.name;
      // Its first open starts it with that name, and a second open keeps it.
      expect(await nameOf('C')).toBe('A (copy)');
      expect(await nameOf('C')).toBe('A (copy)');
      // An older index sends no title: the copy starts as it always has.
      expect((await w.send('POST', '/api/internal/items/A/copy-to/D', {}, auth)).status).toBe(201);
      expect(await nameOf('D')).toBe('Untitled');
    });

    // Work Tracker 1567: a copy renamed in the Explorer kept its copy's name in the editor and its browser tab, which
    // read this name, while the Explorer read the index's.
    it('takes a rename at the index, on a copy before its first open and after it', async () => {
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      const copied = await w.send(
        'POST',
        '/api/internal/items/A/copy-to/C',
        { title: 'A (copy)' },
        auth,
      );
      expect(copied.status).toBe(201);
      const rename = (title: string) =>
        w.send('POST', '/api/internal/items/C/title', { title }, auth);
      const nameOf = async (id: string) =>
        (
          await (
            await w.send('GET', `/api/${item}s/${id}`)
          ).json<Record<string, { name: string }>>()
        )[item]!.name;
      // Renamed before anyone opens it: its first open starts it with the new name.
      expect((await rename('Renamed')).status).toBe(200);
      expect(await nameOf('C')).toBe('Renamed');
      // Renamed again once started: the next open (a reload) reads it, and the same name again changes nothing.
      expect((await rename('Renamed Twice')).status).toBe(200);
      expect(await nameOf('C')).toBe('Renamed Twice');
      expect((await rename('Renamed Twice')).status).toBe(200);
      expect(await nameOf('C')).toBe('Renamed Twice');
      // An item this api never started takes nothing, and answers the index all the same.
      expect(
        (await w.send('POST', '/api/internal/items/Z/title', { title: 'Ghost' }, auth)).status,
      ).toBe(200);
    });

    it(`purges a ${item}: every row of its store`, async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      const held = w.items.get('A')!;
      if (keepsReaders)
        held.db
          .prepare(
            "INSERT INTO reader_views (id, kind, person, opened_at, seen_at, ended) VALUES ('rv_a', 'named', 'user_r', 1, 1, 1)",
          )
          .run();
      const res = await w.send('DELETE', '/api/internal/items/A', undefined, auth);
      expect(res.status).toBe(200);
      expect(
        held.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'").get()!.n,
      ).toBe(0);
    });

    // liveworkspace/docs/specs/006-media/previews.md "The export door": the item draws itself for liveworkspace's previews, on the
    // index's key or the media service's, and stores nothing.
    it(`draws the ${store} for the previews, versioned by its save, on either key`, async () => {
      const w = world({ INDEX_KEY: 'index-key', MEDIA_KEY: 'media-key' });
      await create(w, 'A', [
        { id: 't1', name: 'One', elements: [box('a')] },
        { id: 't2', name: 'Empty', elements: [] },
      ]);
      const exported = (query: string, headers: Record<string, string> = auth) =>
        w.send('GET', `/api/internal/items/A/export?format=svg${query}`, undefined, headers);

      const first = await exported('');
      expect(first.status).toBe(200);
      expect(first.headers.get('Content-Type')).toContain('image/svg+xml');
      expect(await first.text()).toContain('<svg');
      const etag = first.headers.get('ETag')!;
      expect(etag).toBeTruthy();

      const media = { Authorization: 'Bearer media-key' };
      expect((await exported('', media)).status).toBe(200);
      expect((await exported('', { ...media, 'If-None-Match': etag })).status).toBe(304);
      expect((await exported('&tab=t2')).status).toBe(204);
      expect((await exported('&tab=nope')).status).toBe(404);
      expect((await exported('', { Authorization: 'Bearer nope' })).status).toBe(401);
      const never = await w.send('GET', '/api/internal/items/Z/export?format=svg', undefined, auth);
      expect(never.status).toBe(404);
      // The media service's key opens only this door.
      expect((await w.send('DELETE', '/api/internal/items/A', undefined, media)).status).toBe(401);
    });

    // What they left as a guest before signing in is under the guest's id and reaction person; the index names the
    // guests merged into the account (`guests`, Work Tracker 1241), and each reads Deleted account as the account's.
    it("takes a closed account's name off what it left as a merged guest, its reactions too, and no one else's", async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      const held = w.items.get('A')!;
      const reaction = async (person: string, name: string) => ({
        emoji: 'heart',
        by: `k-${name}`,
        name,
        person: await reactionPersonFor(person),
      });
      const data = JSON.stringify({
        elements: [
          {
            ...box('a'),
            comments: [
              {
                id: 'c1',
                authorId: 'guest_was',
                authorName: 'Ada as a guest',
                text: 'hi',
                reactions: [
                  await reaction('user_ada', 'Ada'),
                  await reaction('guest_was', 'Ada as a guest'),
                  await reaction('guest_other', 'Cy'),
                ],
              },
              { id: 'c2', authorId: 'guest_other', authorName: 'Cy', text: 'yo' },
            ],
          },
        ],
      });
      held.db.prepare('UPDATE tabs SET data = ?, rev = rev + 1').run(data);
      if (keepsVersions) {
        held.db
          .prepare(
            `INSERT INTO tab_versions (id, tab_id, rev, kind, author_id, author_name, author_color, tab_name, data, bytes,
           element_count, saved_at, created_at)
         VALUES ('v_1', 't1', 1, 'manual', 'guest_was', 'Ada as a guest', '#000', 'Board', ?, 1, 1, 1, 1)`,
          )
          .run(data);
        // A named version in the snapshots' store (Work Tracker 1097) holds them too.
        held.db
          .prepare(
            `INSERT INTO snapshots (id, item_id, name, kind, author_id, author_name, author_color, bytes, chunks, created_at)
         VALUES ('s_1', 'tab:t1', 'Named', 'manual', 'guest_was', 'Ada as a guest', '#000', 1, 1, 1)`,
          )
          .run();
        held.db
          .prepare("INSERT INTO snapshot_chunks (snapshot_id, seq, data) VALUES ('s_1', 0, ?)")
          .run(data);
        held.db
          .prepare(
            `INSERT INTO tab_named_versions (snapshot_id, tab_id, rev, tab_name, element_count, saved_at)
         VALUES ('s_1', 't1', 2, 'Board', 1, 1)`,
          )
          .run();
      }
      if (countsVisits) {
        // A visit each: Ada's as a guest, which this app never heard of at her sign-in, and another guest's.
        const visit = held.db.prepare(
          `INSERT INTO tab_attendance (tab_id, person_key, name, color, picture, guest, joined_at, seen_at)
         VALUES ('t1', ?, ?, '#000', NULL, 1, 1, 2)`,
        );
        visit.run(await collabKeyFor('guest_was'), 'Ada as a guest');
        visit.run(await collabKeyFor('guest_other'), 'Cy');
      }
      // The door refuses a guests list that is not guest ids.
      expect(
        (
          await w.send(
            'POST',
            '/api/internal/people/user_ada/purge',
            { items: ['A'], guests: ['user_bea'] },
            auth,
          )
        ).status,
      ).toBe(400);
      const res = await w.send(
        'POST',
        '/api/internal/people/user_ada/purge',
        { items: ['A'], guests: ['guest_was'] },
        auth,
      );
      expect(await res.json()).toEqual({ ok: true, anonymised: 1, unreached: [] });
      type Stored = {
        elements: {
          comments: {
            authorId: string;
            authorName: string;
            reactions?: { by: string; name: string; person: string }[];
          }[];
        }[];
      };
      const stored = JSON.parse(
        String(held.db.prepare('SELECT data FROM tabs').get()!.data),
      ) as Stored;
      const [mine, theirs] = stored.elements[0]!.comments;
      expect([mine!.authorId, mine!.authorName]).toEqual(['deleted', 'Deleted account']);
      expect([theirs!.authorId, theirs!.authorName]).toEqual(['guest_other', 'Cy']);
      expect(mine!.reactions!.map((r) => [r.by, r.name, r.person === 'deleted'])).toEqual([
        ['k-Ada', 'Deleted account', true],
        ['k-Ada as a guest', 'Deleted account', true],
        ['k-Cy', 'Cy', false],
      ]);
      if (countsVisits)
        expect(
          held.db
            .prepare('SELECT name FROM tab_attendance ORDER BY name')
            .all()
            .map((r) => r.name),
        ).toEqual(['Cy', 'Deleted account']);
      if (!keepsVersions) return;
      // The versions the held keeps hold the same comments and reactions.
      const version = held.db
        .prepare('SELECT author_id, author_name, data FROM tab_versions')
        .get() as { author_id: string; author_name: string; data: string };
      expect([version.author_id, version.author_name]).toEqual(['deleted', 'Deleted account']);
      expect(version.data).not.toContain('guest_was');
      expect(version.data).not.toContain(await reactionPersonFor('guest_was'));
      expect(version.data).toContain(await reactionPersonFor('guest_other'));
      const named = held.db
        .prepare(
          `SELECT s.author_id, s.author_name, c.data FROM snapshots s
           JOIN snapshot_chunks c ON c.snapshot_id = s.id WHERE s.id = 's_1'`,
        )
        .get() as { author_id: string; author_name: string; data: string };
      expect([named.author_id, named.author_name]).toEqual(['deleted', 'Deleted account']);
      expect(named.data).not.toContain('guest_was');
      expect(named.data).not.toContain(await reactionPersonFor('guest_was'));
      expect(named.data).toContain(await reactionPersonFor('guest_other'));
    });

    it(`takes a closed account's name off the ${store}s that name them, and starts none`, async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      const held = w.items.get('A')!;
      const data = JSON.stringify({
        elements: [
          {
            ...box('a'),
            comments: [
              { id: 'c1', authorId: 'user_ada', authorName: 'Ada', text: 'hi' },
              { id: 'c2', authorId: 'user_bea', authorName: 'Bea', text: 'yo' },
            ],
          },
        ],
      });
      held.db.prepare('UPDATE tabs SET data = ?, rev = rev + 1').run(data);
      held.db.prepare(`UPDATE ${store} SET owner_id = 'user_ada'`).run();
      // An email claim each, Ada's going with her account.
      const claim = held.db.prepare('INSERT INTO notify_claims (key, sender, at) VALUES (?, ?, ?)');
      claim.run('k-ada', 'user_ada', Date.now());
      claim.run('k-bea', 'user_bea', Date.now());
      const res = await w.send(
        'POST',
        '/api/internal/people/user_ada/purge',
        { items: ['A', 'Z'] },
        auth,
      );
      expect(await res.json()).toEqual({ ok: true, anonymised: 2, unreached: [] });
      const stored = JSON.parse(String(held.db.prepare('SELECT data FROM tabs').get()!.data)) as {
        elements: { comments: { authorId: string; authorName: string }[] }[];
      };
      expect(stored.elements[0]!.comments.map((c) => [c.authorId, c.authorName])).toEqual([
        ['deleted', 'Deleted account'],
        ['user_bea', 'Bea'],
      ]);
      expect(held.db.prepare(`SELECT owner_id FROM ${store}`).get()).toEqual({
        owner_id: 'deleted',
      });
      expect(held.db.prepare('SELECT sender FROM notify_claims').all()).toEqual([
        { sender: 'user_bea' },
      ]);
      // Z was never started: its storage stays empty.
      const z = w.items.get('Z');
      expect(
        z
          ? z.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'").get()!.n
          : 0,
      ).toBe(0);
    });

    // liveworkspace/docs/specs/014-snapshots/snapshots.md "When an account closes" (Work Tracker 1310): the snapshots they
    // took in someone else's item read Deleted account, as a guest merged into them too, when it is next opened;
    // the bodies and the owner's own snapshot are left as they were.
    it(`names a closed account Deleted account on the snapshots it took in someone else's ${store}`, async () => {
      vi.spyOn(console, 'info').mockImplementation(() => {});
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      // Ada edits the owner's item through an edit link, as a guest and then as an account.
      index.levelOf = () => 'edit';
      const take = async (name: string, person: string) => {
        const res = await w.send('POST', `/api/${item}s/A/snapshots`, { name }, as(person));
        expect(res.status).toBe(201);
      };
      await take('Mine', OWNER);
      await take('Theirs', 'user_ada');
      await take('As a guest', 'guest_was');
      const db = w.items.get('A')!.db;
      const bodies = db
        .prepare('SELECT snapshot_id, seq, data FROM snapshot_chunks ORDER BY rowid')
        .all();
      const owners = db.prepare('SELECT * FROM snapshots WHERE author_id = ?').all(OWNER);

      const close = () =>
        w.send(
          'POST',
          '/api/internal/people/user_ada/purge',
          { items: ['A'], guests: ['guest_was'] },
          auth,
        );
      expect((await close()).status).toBe(200);

      // Opened again after the close: the list reads them as Deleted account.
      const listed = await w.send('GET', `/api/${item}s/A/snapshots`);
      const { snapshots } = await listed.json<{
        snapshots: { name: string; author: { id: string; name: string } | null }[];
      }>();
      expect(snapshots.map((s) => [s.name, s.author?.name])).toEqual([
        ['As a guest', 'Deleted account'],
        ['Theirs', 'Deleted account'],
        ['Mine', owners[0]!.author_name],
      ]);
      expect(
        db.prepare("SELECT COUNT(*) AS n FROM snapshots WHERE author_id = 'deleted'").get(),
      ).toEqual({ n: 2 });
      expect(db.prepare('SELECT * FROM snapshots WHERE author_id = ?').all(OWNER)).toEqual(owners);
      expect(
        db.prepare('SELECT snapshot_id, seq, data FROM snapshot_chunks ORDER BY rowid').all(),
      ).toEqual(bodies);
      // The index asks again within the linger window: nothing more changes.
      expect((await close()).status).toBe(200);
      expect(
        db.prepare("SELECT COUNT(*) AS n FROM snapshots WHERE author_id = 'deleted'").get(),
      ).toEqual({ n: 2 });
    });

    if (keepsVersions) {
      // docs/specs/006-item/blueprints/version-history.md VH7: a version keeps the same comments, and may name them.
      it(`takes a closed account's name off the versions the ${item} keeps`, async () => {
        vi.spyOn(console, 'info').mockImplementation(() => {});
        const w = world({ INDEX_KEY: 'index-key' });
        await create(w, 'A');
        const held = w.items.get('A')!;
        const data = JSON.stringify({
          elements: [
            { ...box('a'), comments: [{ id: 'c1', authorId: 'user_ada', authorName: 'Ada' }] },
          ],
        });
        held.db
          .prepare(
            `INSERT INTO tab_versions (id, tab_id, rev, kind, author_id, author_name, author_color, tab_name, data, bytes,
           element_count, saved_at, created_at)
         VALUES ('v_1', 't1', 1, 'manual', 'user_ada', 'Ada', '#000', 'Board', ?, 1, 1, 1, 1)`,
          )
          .run(data);
        const res = await w.send(
          'POST',
          '/api/internal/people/user_ada/purge',
          { items: ['A'] },
          auth,
        );
        expect(res.status).toBe(200);
        const row = held.db
          .prepare('SELECT author_id, author_name, data FROM tab_versions')
          .get() as { author_id: string; author_name: string; data: string };
        expect([row.author_id, row.author_name]).toEqual(['deleted', 'Deleted account']);
        expect(row.data).not.toContain('user_ada');
      });
    }

    // liveworkspace/docs/specs/003-accounts/data-export.md "The apps' doors": the item's threads with their real
    // authors, read in its own object, which an item never started is not made by.
    it(`answers the data export every comment thread with its author, and starts no ${item}`, async () => {
      const w = world({ INDEX_KEY: 'index-key', DATA_EXPORT_KEY: 'data-key' });
      await create(w, 'A');
      const thread = {
        comments: [
          {
            id: 'c1',
            authorId: 'user_ada',
            authorName: 'Ada',
            authorColor: '#000',
            text: 'hi',
            createdAt: 5,
          },
        ],
        resolved: false,
      };
      w.items
        .get('A')!
        .db.prepare('UPDATE tabs SET data = ?, rev = rev + 1')
        .run(JSON.stringify({ elements: [{ ...box('a'), commentThread: thread }] }));
      const data = { Authorization: 'Bearer data-key' };
      const res = await w.send(
        'GET',
        '/api/internal/items/A/export?format=comments',
        undefined,
        data,
      );
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({
        threads: [
          {
            id: threadsNameTab ? 't1:a' : 'a',
            tabId: 't1',
            tabName: 'Board',
            on: 'a',
            resolved: false,
            comments: [
              { id: 'c1', authorId: 'user_ada', authorName: 'Ada', text: 'hi', createdAt: 5 },
            ],
          },
        ],
      });
      const missing = await w.send(
        'GET',
        '/api/internal/items/Z/export?format=comments',
        undefined,
        data,
      );
      expect(missing.status).toBe(404);
      const z = w.items.get('Z');
      expect(
        z
          ? z.db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type = 'table'").get()!.n
          : 0,
      ).toBe(0);
    });

    it('ends the sessions of revoked codes, refusing a body that is not codes', async () => {
      const w = world({ INDEX_KEY: 'index-key' });
      await create(w, 'A');
      const ok = await w.send('POST', '/api/internal/items/A/revoke', { codes: ['abc'] }, auth);
      expect(ok.status).toBe(200);
      expect(await ok.json()).toEqual({ ok: true, closed: 0 });
      const bad = await w.send('POST', '/api/internal/items/A/revoke', { codes: 'abc' }, auth);
      expect(bad.status).toBe(400);
    });
  });
}
