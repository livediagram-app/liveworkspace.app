import { IndexError } from '@liveworkspace/index-client';
import { guestTokenFor } from '@liveworkspace/index-client/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  index,
  itemGrant,
  itemGrantRefusal,
  itemGrantRefusalDomains,
  stubFetch,
  type ApiClientBindings,
} from './api-client-kit';
import { describeApiClientImages } from './api-client-images-suite';
import { describeApiClientTabs } from './api-client-tabs-suite';

export { grantsMock, indexClientMock, index, itemGrant, stubFetch } from './api-client-kit';

/** A product's api client over a stubbed fetch: identity, links, creates, saves, tabs and pictures. */
export function describeApiClient(bindings: ApiClientBindings): void {
  const {
    noun,
    app,
    client,
    images,
    GUEST_TOKEN_STORAGE_KEY,
    opensLinkBy,
    intent,
    openHeader,
    keepsDeck,
    metaAction,
  } = bindings;
  const {
    apiCreateItem,
    apiLoadItem,
    apiSaveItemMeta,
    apiLoadShared,
    apiSharedTabs,
    apiDeleteTab,
    setSessionSharePassword,
    setTokenProvider,
    apiHeaders,
  } = client;
  const apiDeleteImage = images?.apiDeleteImage;

  // The token provider and the share password are the module's, so a case leaves neither behind.
  afterEach(() => {
    setTokenProvider(null);
    setSessionSharePassword(null);
  });

  // Every branch of `apiHeaders` answers a plain object, so a case can read a header by its name.
  async function call(...args: Parameters<typeof apiHeaders>): Promise<Record<string, string>> {
    return (await apiHeaders(...args)) as Record<string, string>;
  }

  // Who a request is from (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Guests"): the account's token, else the
  // guest's, both as the Bearer; a link visitor with neither sends no identity at all.
  describe('apiHeaders', () => {
    afterEach(() => localStorage.clear());

    it('sends no identity without a token of either kind', async () => {
      const h = await call('guest_1');
      expect(h.Authorization).toBeUndefined();
      expect(h['X-Owner-Id']).toBeUndefined();
    });

    it('sends the guest token as the Bearer', async () => {
      const token = guestTokenFor('guest_1');
      localStorage.setItem(GUEST_TOKEN_STORAGE_KEY, token);
      expect((await call('guest_1')).Authorization).toBe(`Bearer ${token}`);
    });

    it('prefers the account token to the guest one', async () => {
      localStorage.setItem(GUEST_TOKEN_STORAGE_KEY, guestTokenFor('guest_1'));
      setTokenProvider(async () => 'jwt-token-abc');
      expect((await call('ignored')).Authorization).toBe('Bearer jwt-token-abc');
    });

    it('refuses an account id with no account token rather than sending it as a guest', async () => {
      setTokenProvider(async () => null);
      await expect(call('user_2abcdefghijklmnopqrstuvwxyz')).rejects.toThrow();
    });

    it('body opt adds Content-Type', async () => {
      expect((await call('guest_1', { body: true }))['Content-Type']).toBe('application/json');
    });

    it('share opt adds X-Share-Code, and null adds nothing', async () => {
      expect((await call('guest_1', { share: 'ABCD2345' }))['X-Share-Code']).toBe('ABCD2345');
      expect((await call('guest_1', { share: null }))['X-Share-Code']).toBeUndefined();
    });

    it('bearer + share: a signed-in visitor on a link still carries the code', async () => {
      setTokenProvider(async () => 'jwt-token-xyz');
      const h = await call('ignored', { share: 'IJKL0123' });
      expect(h.Authorization).toBe('Bearer jwt-token-xyz');
      expect(h['X-Share-Code']).toBe('IJKL0123');
    });

    it('attaches X-Share-Password once a session password is set (docs/specs/013-workspace/share-password.md)', async () => {
      expect((await call('guest_1'))['X-Share-Password']).toBeUndefined();
      setSessionSharePassword('hunter2');
      expect((await call('guest_1'))['X-Share-Password']).toBe('hunter2');
      setSessionSharePassword(null);
      expect((await call('guest_1'))['X-Share-Password']).toBeUndefined();
    });

    describe('as a guest', () => {
      const asGuest = guestTokenFor('guest_1');
      beforeEach(() => localStorage.setItem(GUEST_TOKEN_STORAGE_KEY, asGuest));

      it("guest path: no provider, sends the guest token's Bearer", async () => {
        const h = await call('guest-uuid-1');
        expect(h.Authorization).toBe(`Bearer ${asGuest}`);
      });

      it("guest path: provider returning null falls back to the guest token's Bearer", async () => {
        // Signed-out session: useAuth().getToken() resolves to null, so the
        // provider is registered but currently inert. The request still
        // carries the guest token (the editor stays usable for signed-out
        // visitors).
        setTokenProvider(async () => null);
        const h = await call('guest-uuid-2');
        expect(h.Authorization).toBe(`Bearer ${asGuest}`);
      });

      it("bearer path: provider returning a token sends the account's Bearer, not the guest's", async () => {
        setTokenProvider(async () => 'jwt-token-abc');
        const h = await call('client-passed-id-ignored');
        expect(h.Authorization).toBe('Bearer jwt-token-abc');
      });

      it('body opt adds Content-Type: application/json on guest path', async () => {
        const h = await call('guest-uuid-3', { body: true });
        expect(h.Authorization).toBe(`Bearer ${asGuest}`);
        expect(h['Content-Type']).toBe('application/json');
      });

      it('body opt adds Content-Type on bearer path too', async () => {
        setTokenProvider(async () => 'jwt-token-def');
        const h = await call('ignored', { body: true });
        expect(h.Authorization).toBe('Bearer jwt-token-def');
        expect(h['Content-Type']).toBe('application/json');
      });

      it('share opt adds X-Share-Code', async () => {
        const h = await call('guest-uuid-4', { share: 'ABCD2345' });
        expect(h.Authorization).toBe(`Bearer ${asGuest}`);
        expect(h['X-Share-Code']).toBe('ABCD2345');
      });

      it('share + body together emit all three headers', async () => {
        const h = await call('guest-uuid-5', { share: 'EFGH6789', body: true });
        expect(h.Authorization).toBe(`Bearer ${asGuest}`);
        expect(h['X-Share-Code']).toBe('EFGH6789');
        expect(h['Content-Type']).toBe('application/json');
      });

      it('share: null is treated as absent (no X-Share-Code header)', async () => {
        // Several call sites pass `share: shareCode ?? null` where the
        // user is an owner (no share code in scope). A null value must
        // not emit an X-Share-Code: "" header, which the api would
        // mis-parse as a share visit. Verifies the truthy guard.
        const h = await call('guest-uuid-6', { share: null });
        expect(h['X-Share-Code']).toBeUndefined();
        expect(h.Authorization).toBe(`Bearer ${asGuest}`);
      });
    });
  });

  // A link opens a document at the level its grant says (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Sharing and
  // access"): the index answers the grant, or why not; the document is then read once.
  if (opensLinkBy === 'grant')
    describe('apiLoadShared', () => {
      afterEach(() => {
        vi.unstubAllGlobals();
        setSessionSharePassword(null);
        itemGrant.mockReset();
        itemGrantRefusal.mockReset().mockReturnValue(null);
        itemGrantRefusalDomains.mockReset().mockReturnValue(null);
      });

      const GRANT = {
        grant: 'g',
        level: 'participate',
        tabId: 'tab-2',
        expiresAt: Date.now() + 600_000,
      };

      it('asks for a password the link needs', async () => {
        itemGrant.mockResolvedValue(null);
        itemGrantRefusal.mockReturnValue('password_required');
        expect(await apiLoadShared('CODE2345', 'guest-1', 'p1')).toEqual({
          passwordRequired: true,
          invalid: false,
        });
      });

      it('says a wrong password was wrong', async () => {
        itemGrant.mockResolvedValue(null);
        itemGrantRefusal.mockReturnValue('password_invalid');
        expect(await apiLoadShared('CODE2345', 'guest-2', 'p1')).toEqual({
          passwordRequired: true,
          invalid: true,
        });
      });

      // liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Sharing and access": the sign-in rule's refusals
      // open the restricted page, with the domains the index named.
      it('shows the restricted page for a sign-in refusal, with its domains', async () => {
        itemGrant.mockResolvedValue(null);
        itemGrantRefusal.mockReturnValue('domain_not_allowed');
        itemGrantRefusalDomains.mockReturnValue(['acme.com']);
        expect(await apiLoadShared('CODE2345', 'guest-9', 'p1')).toEqual({
          passwordRequired: true,
          invalid: false,
          restricted: { reason: 'domain', domains: ['acme.com'] },
        });
      });

      it('opens nothing for a revoked link', async () => {
        itemGrant.mockResolvedValue(null);
        itemGrantRefusal.mockReturnValue('not_found');
        expect(await apiLoadShared('CODE2345', 'guest-3', 'p1')).toBeNull();
      });

      it('reads the item once, at the grant’s level and tab', async () => {
        itemGrant.mockResolvedValue(GRANT);
        stubFetch(200, { [noun]: { id: 'p1' } });
        const res = await apiLoadShared('CODE2345', 'guest-4', 'p1');
        expect(res).toMatchObject({ [noun]: { id: 'p1' }, role: 'participate', tabId: 'tab-2' });
        expect(itemGrant).toHaveBeenCalledWith(
          'p1',
          { code: 'CODE2345', password: null },
          { fresh: true },
        );
        expect(vi.mocked(fetch)).toHaveBeenCalledOnce();
        const [url, init] = vi.mocked(fetch).mock.calls[0]!;
        expect(url).toBe(`/api/${noun}s/p1`);
        expect(new Headers(init!.headers).get('X-Share-Code')).toBe('CODE2345');
      });

      it('resolves the code at the index when the address names no item', async () => {
        index.resolveShare.mockResolvedValue({ item: { id: 'p9' } });
        itemGrant.mockResolvedValue(GRANT);
        stubFetch(200, { [noun]: { id: 'p9' } });
        const res = await apiLoadShared('CODE9999', 'guest-5');
        expect(index.resolveShare).toHaveBeenCalledWith('CODE9999', null);
        expect(res).toMatchObject({ [noun]: { id: 'p9' } });
      });
    });

  if (opensLinkBy === 'api')
    describe('apiLoadShared password gate (docs/specs/013-workspace/share-password.md)', () => {
      afterEach(() => {
        vi.unstubAllGlobals();
        setSessionSharePassword(null);
      });

      // liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Sharing and access": the sign-in rule's refusals
      // open the restricted page with the domains named; a bare 401 or 403 (an older api) still opens the password gate.
      it('opens the restricted page for a sign-in refusal, and the password gate for a bare one', async () => {
        stubFetch(401, { error: 'sign_in_required', domains: [] });
        expect(await apiLoadShared('CODE2345', 'guest-7')).toEqual({
          passwordRequired: true,
          invalid: false,
          restricted: { reason: 'sign_in', domains: [] },
        });
        stubFetch(403, { error: 'domain_not_allowed', domains: ['acme.com'] });
        expect(await apiLoadShared('CODE2345', 'guest-8')).toEqual({
          passwordRequired: true,
          invalid: false,
          restricted: { reason: 'domain', domains: ['acme.com'] },
        });
        stubFetch(403, {});
        expect(await apiLoadShared('CODE2345', 'guest-9')).toEqual({
          passwordRequired: true,
          invalid: true,
        });
      });

      it('returns passwordRequired (not invalid) on 401', async () => {
        stubFetch(401, { error: 'password_required' });
        const res = await apiLoadShared('CODE2345', 'guest-1');
        expect(res).toEqual({ passwordRequired: true, invalid: false });
      });

      it('returns passwordRequired with invalid=true on 403 (wrong password)', async () => {
        stubFetch(403, { error: 'password_invalid' });
        const res = await apiLoadShared('CODE2345', 'guest-2');
        expect(res).toEqual({ passwordRequired: true, invalid: true });
      });

      it('returns null on 404 (revoked / nonexistent)', async () => {
        stubFetch(404, {});
        expect(await apiLoadShared('CODE2345', 'guest-3')).toBeNull();
      });

      it('resolves the document + role on 200', async () => {
        stubFetch(200, { [noun]: { id: 'd1' }, role: 'view' });
        const res = await apiLoadShared('CODE2345', 'guest-4');
        expect(res).toMatchObject({ role: 'view', [noun]: { id: 'd1' }, tabId: null });
      });

      it("carries a tab-scoped link's tab (docs/specs/013-workspace/tab-scoped-share-links.md)", async () => {
        stubFetch(200, { [noun]: { id: 'd1' }, role: 'edit', tabId: 'tab-2' });
        const res = await apiLoadShared('CODE2345', 'guest-5');
        expect(res).toMatchObject({ role: 'edit', tabId: 'tab-2' });
      });
    });

  // `expectOk`, `expectOkOrNull`, `expectOkVoid`, and `expectOkOr404Void`
  // are module-private helpers that every api function in this file
  // passes its Response through. Their contract is observable from the
  // outside via the api functions themselves, so the cases below pin
  // each helper through a representative caller. A regression in any
  // one of these helpers (e.g. the error message format changing, the
  // 404-tolerance dropping, a missing await on res.json()) would
  // silently break error reporting across every endpoint downstream.
  describe('response helpers (observed through api callers)', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    describe('expectOk (via apiSharedTabs)', () => {
      it('returns the parsed body on 200', async () => {
        const sharedTabs = { tabs: 1, [`${noun}s`]: 2 };
        stubFetch(200, { sharedTabs });
        expect(await apiSharedTabs('owner-1', 'diag-1')).toEqual(sharedTabs);
      });

      it('throws "<action> failed: <status>" on 500', async () => {
        // The thrown message is what the editor surfaces through the
        // generic error toast. Locking the shape ("shared tabs
        // failed: 500") ensures a regression in `expectOk` (e.g.
        // dropping the status) doesn't quietly remove the diagnostic
        // signal users see when they report an issue.
        stubFetch(500);
        await expect(apiSharedTabs('owner-1', 'diag-1')).rejects.toThrow('shared tabs failed: 500');
      });
    });

    describe('expectOkOrNull (via apiLoadItem)', () => {
      it('returns the parsed item on 200', async () => {
        // apiLoadItem is wrapped in dedupeInFlight keyed by
        // `${ownerId}|${id}`, so each test below uses a unique key
        // pair to avoid collecting a cached promise from a prior
        // case. Without unique keys, the second test in this block
        // would observe the first test's resolved value and the
        // fetch mock would never be consulted.
        const liveDoc = {
          id: 'd-200',
          name: 'Hello',
          createdAt: 0,
          updatedAt: 0,
          shareable: false,
          ownerId: 'o-200',
          tabs: [],
        };
        stubFetch(200, { [noun]: liveDoc });
        const got = await apiLoadItem('o-200', 'd-200');
        expect(got).toEqual(liveDoc);
      });

      it('returns null on 404 (the load-doesnt-exist path)', async () => {
        // The 404 contract is what lets `/document/<unknown-id>`
        // surface the NotFound page instead of throwing into the
        // editor's load effect. A regression that re-threw 404
        // would tip every welcome flow + share-resolution into a
        // crash boundary.
        stubFetch(404, {});
        const got = await apiLoadItem('o-404', 'd-404');
        expect(got).toBeNull();
      });

      it('throws "load failed: <status>" on 500', async () => {
        stubFetch(500);
        await expect(apiLoadItem('o-500', 'd-500')).rejects.toThrow('load failed: 500');
      });
    });

    describe('expectOkVoid (via apiSaveItemMeta)', () => {
      it('resolves quietly on 200 (no body to parse)', async () => {
        // apiSaveItemMeta is a write with no response body. The
        // helper must NOT call res.json() or it would throw on an
        // empty body. Asserting the promise resolves without value
        // pins both the no-throw + no-body contract.
        stubFetch(200);
        await expect(apiSaveItemMeta('owner', { id: 'd-1', name: 'New' })).resolves.toBeUndefined();
      });

      if (keepsDeck)
        it('sends the deck with the deck it was built on (speaker-note-cards.md "Two people writing at once")', async () => {
          stubFetch(200);
          await apiSaveItemMeta('owner', {
            id: 'd-1',
            presentation: '{"decks":[]}',
            presentationBase: null,
          });
          const [, init] = vi.mocked(fetch).mock.calls[0]!;
          expect(JSON.parse(init?.body as string)).toEqual({
            presentation: '{"decks":[]}',
            presentationBase: null,
          });
        });

      if (keepsDeck)
        it('sends the deck synchronously as the page goes, kept alive (speaker-note-cards.md "Saving")', () => {
          stubFetch(200);
          void apiSaveItemMeta(
            'owner',
            { id: 'd-1', presentation: '{"decks":[]}', presentationBase: null },
            null,
            { unload: true },
          );
          // Sent before the call's first await: the page may be gone by then.
          expect(fetch).toHaveBeenCalledTimes(1);
          const [, init] = vi.mocked(fetch).mock.calls[0]!;
          expect(init?.keepalive).toBe(true);
          expect(JSON.parse(init?.body as string)).toEqual({
            presentation: '{"decks":[]}',
            presentationBase: null,
          });
        });

      if (keepsDeck)
        it('takes the usual path for an unloading save with no deck in it', async () => {
          stubFetch(200);
          await apiSaveItemMeta('owner', { id: 'd-1', name: 'New' }, null, { unload: true });
          const [, init] = vi.mocked(fetch).mock.calls[0]!;
          expect(init?.keepalive).toBeUndefined();
        });

      it('throws "save item meta failed: <status>" on 500', async () => {
        stubFetch(500);
        await expect(apiSaveItemMeta('owner', { id: 'd-1', name: 'New' })).rejects.toThrow(
          `${metaAction} failed: 500`,
        );
      });
    });

    describe('expectOkOr404Void (via apiDeleteTab)', () => {
      it('resolves on 200', async () => {
        stubFetch(200);
        await expect(apiDeleteTab('owner', 'd-1', 't-1')).resolves.toBeUndefined();
      });

      it('resolves on 404 (idempotent: concurrent delete already cleared the row)', async () => {
        // The tolerance is the whole point of this helper. Deleting a
        // tab another collaborator deleted at the same moment must not
        // surface as an error toast in the UI.
        stubFetch(404, {});
        await expect(apiDeleteTab('owner', 'd-1', 't-1')).resolves.toBeUndefined();
      });

      it('still throws on a non-200 non-404 (500, etc.)', async () => {
        stubFetch(500);
        await expect(apiDeleteTab('owner', 'd-1', 't-1')).rejects.toThrow('delete tab failed: 500');
      });
    });
  });

  // Internal apiDelete helper, observed through the public callers it
  // backs. Two contracts that matter:
  //
  //   - allow404 default vs opt-out. Most DELETEs are idempotent
  //     ("remove if it exists") and tolerate 404 silently; two callers
  //     (apiDismissSharedWith, apiDeleteImage) opted in to a stricter
  //     behaviour where 404 surfaces as a real error. The helper's
  //     `allow404: false` flag preserves that distinction.
  //   - share-code forwarding. A DELETE that takes a `shareCode`
  //     (delete tab) must round-trip the code as an
  //     `X-Share-Code` request header, otherwise an edit-role
  //     visitor's revoke would 403 server-side.
  //
  // Each branch lives behind a different public function, so the cases
  // below pin both through the smallest representative caller. A
  // regression in the helper (e.g. accidentally inverting the default,
  // or dropping the share-header wire) would silently break either
  // "delete after a peer already removed it" UX or every share-role
  // write path downstream.
  describe('apiDelete (internal, via public DELETE callers)', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
    });

    if (apiDeleteImage)
      describe('allow404 default vs opt-out', () => {
        it('apiDeleteImage (allow404:false) throws on 404', async () => {
          stubFetch(404, {});
          await expect(apiDeleteImage('owner', 'img-404')).rejects.toThrow(
            'delete image failed: 404',
          );
        });

        it('apiDeleteImage resolves on 200 (smoke check the happy path still works)', async () => {
          stubFetch(200);
          await expect(apiDeleteImage('owner', 'img-200')).resolves.toBeUndefined();
        });
      });

    describe('share-code forwarding (X-Share-Code header)', () => {
      it('apiDeleteTab forwards a non-null shareCode as the X-Share-Code header', async () => {
        const fetchSpy = vi.fn().mockResolvedValue(
          new Response('{}', {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
        vi.stubGlobal('fetch', fetchSpy);
        await apiDeleteTab('owner', 'diag-1', 'tab-1', 'SHARE2345');
        expect(fetchSpy).toHaveBeenCalledTimes(1);
        const [, init] = fetchSpy.mock.calls[0] as [unknown, RequestInit];
        const headers = init.headers as Record<string, string>;
        expect(headers['X-Share-Code']).toBe('SHARE2345');
      });

      it('apiDeleteTab omits the X-Share-Code header when shareCode is null', async () => {
        // The owner-path DELETE never wants the share-code header set
        // (it would force the server's share-code branch instead of
        // the simpler owner check). Skipping the field at the call
        // site preserves that.
        const fetchSpy = vi.fn().mockResolvedValue(
          new Response('{}', {
            status: 200,
            headers: { 'Content-Type': 'application/json' },
          }),
        );
        vi.stubGlobal('fetch', fetchSpy);
        await apiDeleteTab('owner', 'diag-1', 'tab-1', null);
        const [, init] = fetchSpy.mock.calls[0] as [unknown, RequestInit];
        const headers = init.headers as Record<string, string>;
        expect(headers['X-Share-Code']).toBeUndefined();
      });
    });
  });

  describe('apiCreateItem persisted body (docs/specs/006-document/tab-folders.md)', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('strips UI-only tab fields (templateChosen, folder) before POSTing', async () => {
      const fetchSpy = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ [noun]: { id: 'd1' } }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
      vi.stubGlobal('fetch', fetchSpy);
      // A tab carrying the editor-only fields that must NOT reach tabs.data:
      // templateChosen (UI state) + folder (per-document link, docs/specs/006-document/tab-folders.md).
      const tab = {
        id: 't1',
        name: 'Tab',
        elements: [],
        templateChosen: true,
        folder: 'f1',
      };

      const out = await apiCreateItem('owner', { id: 'd1', name: 'N', tabs: [tab] });

      const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(String(url)).toMatch(new RegExp(`/${noun}s$`));
      expect(init.method).toBe('POST');
      const body = JSON.parse(init.body as string) as { tabs: Record<string, unknown>[] };
      expect(body.tabs[0]).not.toHaveProperty('templateChosen');
      expect(body.tabs[0]).not.toHaveProperty('folder');
      expect(body.tabs[0]).toMatchObject({ id: 't1', name: 'Tab' });
      expect(out).toEqual({ id: 'd1' });
    });

    // liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Items": the index makes the item first, and its grant lets the
    // content in; the placement is the index's, never the api's.
    it('creates the item at the index, then the content with its grant', async () => {
      const fetchSpy = vi.fn().mockResolvedValue(Response.json({ [noun]: { id: 'd2' } }));
      vi.stubGlobal('fetch', fetchSpy);
      await apiCreateItem('owner', {
        id: 'd2',
        name: 'N',
        tabs: [],
        folderId: 'f1',
        teamId: 'team1',
      });
      expect(index.createItem).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'd2',
          app,
          title: 'N',
          folderId: 'f1',
          teamId: 'team1',
        }),
      );
      const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(new Headers(init.headers).get('X-Index-Grant')).toBe('g');
      const body = JSON.parse(init.body as string) as Record<string, unknown>;
      expect(body).not.toHaveProperty('folderId');
      expect(body).not.toHaveProperty('teamId');
    });
  });

  describe('apiCreateItem placement (docs/specs/013-workspace/folders.md "Placement on create")', () => {
    afterEach(() => vi.unstubAllGlobals());

    const sentBody = async (d: object) => {
      const fetchSpy = vi
        .fn()
        .mockResolvedValue(new Response(JSON.stringify({ [noun]: { id: 'd1' } }), { status: 201 }));
      vi.stubGlobal('fetch', fetchSpy);
      await apiCreateItem('owner', d);
      const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      return JSON.parse(init.body as string) as Record<string, unknown>;
    };

    it('files the team and folder at the index, not in the content body', async () => {
      const body = await sentBody({ id: 'd1', name: 'N', teamId: 't1', folderId: 'f1' });
      expect(index.createItem).toHaveBeenLastCalledWith(
        expect.objectContaining({ teamId: 't1', folderId: 'f1' }),
      );
      expect(body).not.toHaveProperty('teamId');
      expect(body).not.toHaveProperty('folderId');
    });

    it('leaves placement out when none is chosen', async () => {
      const body = await sentBody({ id: 'd1', name: 'N' });
      expect(body).not.toHaveProperty('teamId');
      expect(body).not.toHaveProperty('folderId');
    });

    it('sends a null folder to the index as the root chosen on purpose (docs/specs/013-workspace/default-folders.md)', async () => {
      await sentBody({ id: 'd1', name: 'N', teamId: null, folderId: null });
      const input = index.createItem.mock.lastCall![0] as Record<string, unknown>;
      expect(input).not.toHaveProperty('teamId');
      expect(input).toHaveProperty('folderId', null);
    });

    it('carries the creation intent (docs/specs/013-workspace/default-folders.md)', async () => {
      const body = await sentBody({ id: 'd1', name: 'N', intent: intent.sent });
      expect(body.intent).toEqual(intent.sent);
      // The index files by the intent's words (its default folders key on them).
      expect(index.createItem).toHaveBeenLastCalledWith(
        expect.objectContaining({ intent: intent.words }),
      );
    });

    it('leaves the intent out when the create keeps a place', async () => {
      const body = await sentBody({ id: 'd1', name: 'N' });
      expect(body).not.toHaveProperty('intent');
    });

    if (openHeader)
      it('records no use for a making that is no use (docs/specs/015-api/api.md)', async () => {
        index.recordOpen.mockClear();
        const body = await sentBody({ id: 'd1', name: 'N', markUsed: false });
        expect(body).not.toHaveProperty('markUsed');
        expect(index.recordOpen).not.toHaveBeenCalled();
      });

    if (openHeader)
      it('records a use at the index for a making that counts', async () => {
        index.recordOpen.mockClear();
        await sentBody({ id: 'd1', name: 'N', markUsed: true });
        await sentBody({ id: 'd2', name: 'N' });
        expect(index.recordOpen.mock.calls).toEqual([
          ['d1', null],
          ['d2', null],
        ]);
      });

    if (!openHeader)
      it('leaves markUsed out: every making in the editor counts, the server default', async () => {
        expect(await sentBody({ id: 'd1', name: 'N' })).not.toHaveProperty('markUsed');
      });

    it('throws the refusal token for a refused placement', async () => {
      vi.stubGlobal(
        'fetch',
        vi
          .fn()
          .mockResolvedValue(
            new Response(JSON.stringify({ error: 'team_forbidden' }), { status: 403 }),
          ),
      );
      await expect(
        apiCreateItem('owner', { id: 'd1', name: 'N', teamId: 't1' }),
      ).rejects.toMatchObject({ status: 403, code: 'team_forbidden' });
    });
  });

  // liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Items": the index holds the canvas's title, and a meta save tells it
  // only when the name changed.
  describe('apiSaveItemMeta renames at the index', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('tells the index a new name once, and nothing for a save that only carries it', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => new Response('{}', { status: 200 })),
      );
      index.updateItem.mockClear();
      await apiSaveItemMeta('owner', { id: 'rn1', name: 'First' });
      await apiSaveItemMeta('owner', { id: 'rn1', name: 'First', tabs: [] });
      await apiSaveItemMeta('owner', { id: 'rn1', tabs: [] });
      expect(index.updateItem.mock.calls).toEqual([['rn1', { title: 'First' }]]);
    });
  });

  // docs/specs/007-editor/new-document-route.md "Retry": a create the index made but the content did not is resumed, not failed
  // again, when the item is the caller's own (Work Tracker #397; the branches are createOrResumeItem's own tests).
  describe('apiCreateItem resumes a create the index already made', () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      itemGrant.mockReset();
    });
    const editGrant = {
      grant: 'resumed',
      level: 'edit',
      tabId: null,
      expiresAt: Date.now() + 600_000,
    };
    const exists = () => index.createItem.mockRejectedValueOnce(new IndexError(409, 'item_exists'));

    it('carries on with its edit grant', async () => {
      exists();
      itemGrant.mockResolvedValueOnce(editGrant);
      const fetchSpy = vi.fn().mockResolvedValue(Response.json({ [noun]: { id: 'd9' } }));
      vi.stubGlobal('fetch', fetchSpy);
      await expect(apiCreateItem('owner', { id: 'd9', name: 'N' })).resolves.toEqual({
        id: 'd9',
      });
      expect(itemGrant).toHaveBeenCalledWith('d9');
      const [, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
      expect(new Headers(init.headers).get('X-Index-Grant')).toBe('resumed');
    });

    it('fails as before when the item is not the caller’s to edit', async () => {
      const fetchSpy = vi.fn();
      vi.stubGlobal('fetch', fetchSpy);
      exists();
      await expect(apiCreateItem('owner', { id: 'd9', name: 'N' })).rejects.toMatchObject({
        status: 409,
        code: 'item_exists',
      });
      exists();
      itemGrant.mockResolvedValueOnce({ ...editGrant, level: 'view' });
      await expect(apiCreateItem('owner', { id: 'd9', name: 'N' })).rejects.toMatchObject({
        status: 409,
      });
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('asks for no grant on any other refusal, and passes a non-index error through', async () => {
      index.createItem.mockRejectedValueOnce(new IndexError(403, 'team_forbidden'));
      await expect(apiCreateItem('owner', { id: 'd9', name: 'N' })).rejects.toMatchObject({
        status: 403,
      });
      const boom = new Error('offline');
      index.createItem.mockRejectedValueOnce(boom);
      await expect(apiCreateItem('owner', { id: 'd9', name: 'N' })).rejects.toBe(boom);
      expect(itemGrant).not.toHaveBeenCalled();
    });
  });

  describeApiClientTabs(bindings);
  if (images) describeApiClientImages(bindings, images);
}
