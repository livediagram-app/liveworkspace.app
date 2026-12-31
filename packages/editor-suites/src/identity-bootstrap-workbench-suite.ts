import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { api, bootstrapOptions, settersOf, type BootstrapBindings } from './identity-bootstrap-kit';
import { nounCapitalised } from './bindings';

// The editor's load in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md "The editor
// in a workbench", I9): no guest migration or guest identity, no participant write, no Explorer lists,
// no share-link read, the session's level, the session's tab; the address is never read.

const guest = { ensureGuestIdentity: vi.fn() };
const seed = vi.fn(async () => {});

export const guestIdentityMock = (): object => guest;
export const seedFetchedMock = (noun: string) => ({
  [`makeSeedFetched${nounCapitalised(noun)}`]: () => seed,
});

export type WorkbenchOpenBindings = BootstrapBindings & {
  ItemTrashedError: new (id: string) => Error;
  /** The item's id where the product's shared load is told it too. */
  sharedLoadId: ['doc-1'] | [];
  /** What the product's shared load answers of a community listing, where it has one: nothing. */
  unlisted?: object;
};

/** A product's open in a workbench and in a workspace frame. */
export function describeWorkbenchOpen({
  noun,
  useIdentityBootstrap,
  resetLoadProgressForTests,
  ItemTrashedError,
  sharedLoadId,
  unlisted = {},
}: WorkbenchOpenBindings): void {
  const PERSON = { id: 'user_1', name: 'Webber', color: '#0ea5e9' };
  const DOC = {
    id: 'doc-1',
    ownerId: 'user_1',
    name: 'Home screen',
    tabs: [{ id: 't1' }, { id: 't2' }],
  };

  const workbenchOf = (over: object = {}) => ({
    scope: noun,
    secret: `lvw_${'a'.repeat(43)}.${'0f'.repeat(32)}`,
    [`${noun}Id`]: 'doc-1',
    tabId: null,
    shareCode: null,
    frame: null,
    origin: 'https://127.0.0.1:5175',
    level: 'edit',
    expiresAt: Date.now() + 60_000,
    person: PERSON,
    workbenchName: 'Acme Editor',
    port: { origin: 'https://127.0.0.1:5175', send: vi.fn(), subscribe: vi.fn(), close: vi.fn() },
    ended: null,
    end: vi.fn(),
    ...over,
  });

  function run(workbench: object) {
    const { fns, set } = settersOf(noun);
    const lastPersistedSelfRef = { current: null as { name: string; color: string } | null };
    const options = bootstrapOptions({
      accountUserId: PERSON.id,
      accountDisplayName: PERSON.name,
      workbench: workbench as never,
      set,
    });
    renderHook(() =>
      useIdentityBootstrap({ ...options, refs: { ...options.refs, lastPersistedSelfRef } }),
    );
    // A setter nothing called is made on being read, so a case can say it never was.
    const read = new Proxy(fns, { get: (made, key: string) => (made[key] ??= vi.fn()) });
    return { set: read, lastPersistedSelfRef };
  }

  beforeEach(() => {
    resetLoadProgressForTests();
    // An address the workbench branch must not read: another item, a share code.
    window.history.replaceState(null, '', `/${noun}/other-doc?s=SHARE123`);
    api.apiLoadSelf.mockResolvedValue({ id: 'user_1', name: 'Stored', color: '#111' });
    api.apiLoadItem.mockResolvedValue(DOC);
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  describe('useIdentityBootstrap in a workbench', () => {
    it('loads the session’s item as the person, writing nothing and listing nothing', async () => {
      const { set, lastPersistedSelfRef } = run(workbenchOf());

      await vi.waitFor(() => expect(set.setHydrated).toHaveBeenCalledWith(true));

      expect(api.apiLoadSelf).toHaveBeenCalledWith('user_1');
      expect(api.apiLoadItem).toHaveBeenCalledWith('user_1', 'doc-1');
      expect(api.apiSaveSelf).not.toHaveBeenCalled();
      expect(api.apiLoadShared).not.toHaveBeenCalled();
      expect(guest.ensureGuestIdentity).not.toHaveBeenCalled();
      expect(set.setSelfParticipant).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'user_1', name: 'Stored', status: 'online' }),
      );
      expect(lastPersistedSelfRef.current).toEqual({ name: 'Stored', color: '#111' });
      expect(set.setItemId).toHaveBeenCalledWith('doc-1');
      expect(set.setItemServerStored).toHaveBeenCalledWith(true);
      expect(set.setIsOwner).toHaveBeenCalledWith(true);
      expect(set.setSessionRole).toHaveBeenCalledWith('edit');
      expect(set.setNameConfirmed).toHaveBeenCalledWith(true);
      expect(set.setIdentityPromptOpen).not.toHaveBeenCalled();
      expect(set.setSessionShareCode).not.toHaveBeenCalled();
      expect(set.setLoadingItem).toHaveBeenCalledWith(false);
      expect(seed).toHaveBeenCalledWith('user_1', DOC, null, null);
    });

    it('takes the session’s level', async () => {
      const { set } = run(workbenchOf({ level: 'view' }));

      await vi.waitFor(() => expect(set.setSessionRole).toHaveBeenCalledWith('view'));
    });

    it('opens the session’s tab first when the item has it', async () => {
      run(workbenchOf({ tabId: 't2' }));
      await vi.waitFor(() => expect(seed).toHaveBeenCalledWith('user_1', DOC, null, 't2'));
    });

    it('ignores a tab the item does not have', async () => {
      run(workbenchOf({ tabId: 'gone' }));
      await vi.waitFor(() => expect(seed).toHaveBeenCalledWith('user_1', DOC, null, null));
    });

    it('shows the person under a random name when they have no record, and still writes none', async () => {
      api.apiLoadSelf.mockRejectedValue(new Error('offline'));
      const { set } = run(workbenchOf({ person: { id: 'user_1', name: null, color: null } }));

      await vi.waitFor(() => expect(set.setHydrated).toHaveBeenCalledWith(true));

      expect(set.setSelfParticipant!.mock.calls[0]![0]).toMatchObject({
        id: 'user_1',
        name: expect.any(String) as string,
        color: expect.any(String) as string,
      });
      expect(api.apiSaveSelf).not.toHaveBeenCalled();
    });

    it('names a person without a stored record by the session', async () => {
      api.apiLoadSelf.mockResolvedValue(null);
      const { set } = run(workbenchOf());

      await vi.waitFor(() => expect(set.setHydrated).toHaveBeenCalledWith(true));

      expect(set.setSelfParticipant).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Webber', color: '#0ea5e9' }),
      );
    });

    it('shows the item missing when the load finds none', async () => {
      api.apiLoadItem.mockResolvedValue(null);
      const { set } = run(workbenchOf());

      await vi.waitFor(() => expect(set.setItemNotFound).toHaveBeenCalledWith(true));
      expect(set.setHydrated).toHaveBeenCalledWith(true);
    });

    it('shows the deleted card for a trashed item, the load error otherwise', async () => {
      api.apiLoadItem.mockRejectedValue(new ItemTrashedError('doc-1'));
      const trashed = run(workbenchOf());
      await vi.waitFor(() => expect(trashed.set.setItemTrashed).toHaveBeenCalledWith(true));

      api.apiLoadItem.mockRejectedValue(new Error('offline'));
      const failed = run(workbenchOf());
      await vi.waitFor(() => expect(failed.set.setLoadError).toHaveBeenCalledWith(true));
      expect(failed.set.setItemTrashed).not.toHaveBeenCalled();
    });
  });

  describe('useIdentityBootstrap in a workspace frame, a document shared with the person', () => {
    const SHARED = { ...DOC, ownerId: 'user_2' };

    it('opens it by its link, at the lower of the link’s role and the session’s level', async () => {
      api.apiLoadShared.mockResolvedValue({
        [noun]: SHARED,
        role: 'edit',
        tabId: null,
        ...unlisted,
      });
      const { set } = run(
        workbenchOf({ scope: 'workspace', shareCode: 'CODE2345', level: 'view' }),
      );

      await vi.waitFor(() => expect(set.setHydrated).toHaveBeenCalledWith(true));

      expect(api.apiLoadShared).toHaveBeenCalledWith('CODE2345', 'user_1', ...sharedLoadId);
      expect(api.apiLoadItem).not.toHaveBeenCalled();
      expect(seed).toHaveBeenCalledWith('user_1', SHARED, 'CODE2345', null);
      expect(set.setSessionShareCode).toHaveBeenCalledWith('CODE2345');
      expect(set.setIsOwner).toHaveBeenCalledWith(false);
      expect(set.setSessionRole).toHaveBeenCalledWith('view');
    });

    it('keeps a view link a view, and opens a scoped link on its tab', async () => {
      api.apiLoadShared.mockResolvedValue({
        [noun]: SHARED,
        role: 'view',
        tabId: 't2',
        ...unlisted,
      });
      const { set } = run(workbenchOf({ scope: 'workspace', shareCode: 'CODE2345', tabId: 't1' }));

      await vi.waitFor(() => expect(set.setHydrated).toHaveBeenCalledWith(true));

      expect(set.setSessionRole).toHaveBeenCalledWith('view');
      expect(set.setSessionTabScope).toHaveBeenCalledWith('t2');
      expect(seed).toHaveBeenCalledWith('user_1', SHARED, 'CODE2345', 't2');
    });

    it('asks for a link’s password, and finds a dead link missing', async () => {
      api.apiLoadShared.mockResolvedValue({ passwordRequired: true, invalid: false });
      const asked = run(workbenchOf({ scope: 'workspace', shareCode: 'CODE2345' }));
      await vi.waitFor(() =>
        expect(asked.set.setSharePasswordGate).toHaveBeenCalledWith({ invalid: false }),
      );
      expect(asked.set.setHydrated).not.toHaveBeenCalled();

      api.apiLoadShared.mockResolvedValue(null);
      const gone = run(workbenchOf({ scope: 'workspace', shareCode: 'GONE2345' }));
      await vi.waitFor(() => expect(gone.set.setItemNotFound).toHaveBeenCalledWith(true));
    });

    it('finds a link that opens another item than the frame asked for missing', async () => {
      api.apiLoadShared.mockResolvedValue({
        [noun]: { ...SHARED, id: 'doc-9' },
        role: 'edit',
        tabId: null,
        ...unlisted,
      });
      const { set } = run(workbenchOf({ scope: 'workspace', shareCode: 'CODE2345' }));

      await vi.waitFor(() => expect(set.setItemNotFound).toHaveBeenCalledWith(true));
      expect(seed).not.toHaveBeenCalled();
    });
  });
}
