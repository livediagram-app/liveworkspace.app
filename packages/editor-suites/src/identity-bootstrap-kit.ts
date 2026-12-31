import { nounCapitalised, type Bound } from './bindings';
import { vi, type Mock } from 'vitest';

// What the open's suites mock of a product, and how they mount its `useIdentityBootstrap`. A product's test file names
// the modules (`vi.mock` reads its path where it is written); what each answers is here.

/** The api client's calls the open makes. */
export const api: Record<'apiLoadSelf' | 'apiSaveSelf' | 'apiLoadItem' | 'apiLoadShared', Mock> = {
  apiLoadSelf: vi.fn(),
  apiSaveSelf: vi.fn(),
  apiLoadItem: vi.fn(),
  apiLoadShared: vi.fn(),
};

export const apiClientMock = (noun: string): Record<string, unknown> => ({
  apiLoadSelf: api.apiLoadSelf,
  apiSaveSelf: api.apiSaveSelf,
  [`apiLoad${nounCapitalised(noun)}`]: api.apiLoadItem,
  apiLoadShared: api.apiLoadShared,
  getSessionSharePassword: () => null,
  readCachedSharePassword: () => null,
  setSessionSharePassword: () => {},
  writeCachedSharePassword: () => {},
});

export type Setters = Record<string, Mock>;

/** The open's setters, each made when first called and read by the item's neutral name (`setLoadingItem`). */
export function settersOf(noun: string): { fns: Setters; set: never } {
  const fns: Setters = {};
  const Noun = nounCapitalised(noun);
  const set = new Proxy(fns, {
    get: (made, key: string) => (made[key.replace(Noun, 'Item')] ??= vi.fn()),
  });
  return { fns, set: set as never };
}

type BootstrapOptions = {
  authLoaded: boolean;
  passwordRetry: number;
  hydrated: boolean;
  accountUserId: string | null;
  accountDisplayName: string | null;
  embed: boolean;
  workbench: never;
  activeId: string;
  selfParticipant: { id: string; name: string; color: string; status: 'online' };
  resetTabs: () => void;
  refs: {
    lastPersistedSelfRef: { current: { name: string; color: string } | null };
    lastSavedTabsRef: { current: never[] };
    lastSavedNameRef: { current: string };
    loadedTabIdsRef: { current: Set<string> };
    noteChangesetSeen: () => void;
  };
  set: never;
};

export const bootstrapOptions = (
  over: Partial<BootstrapOptions> & Pick<BootstrapOptions, 'set'>,
): BootstrapOptions => ({
  authLoaded: true,
  passwordRetry: 0,
  hydrated: false,
  accountUserId: null,
  accountDisplayName: null,
  embed: false,
  workbench: null as never,
  activeId: 't1',
  selfParticipant: { id: 'self', name: 'x', color: '#000', status: 'online' },
  resetTabs: () => {},
  refs: {
    lastPersistedSelfRef: { current: null },
    lastSavedTabsRef: { current: [] },
    lastSavedNameRef: { current: '' },
    loadedTabIdsRef: { current: new Set() },
    noteChangesetSeen: () => {},
  },
  ...over,
});

export type BootstrapBindings = {
  /** The product's word for its item, as its code names calls and setters after it (`apiLoadDocument`). */
  noun: string;
  useIdentityBootstrap: Bound<[options: BootstrapOptions], unknown>;
  resetLoadProgressForTests: () => void;
};
