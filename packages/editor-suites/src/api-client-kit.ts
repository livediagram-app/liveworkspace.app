import { vi, type Mock } from 'vitest';
import { nounCapitalised, type Bound, type TestTab } from './bindings';

// An item's grant and the index are their own modules (each product's grants test, the index client's tests): here
// every request goes straight to the stubbed fetch, and the grant asked for is the one a case names.
export const itemGrant: Mock = vi.fn();
export const itemGrantRefusal: Mock<() => string | null> = vi.fn(() => null);
export const itemGrantRefusalDomains: Mock<() => string[] | null> = vi.fn(() => null);
/** The product's grants module, whose names carry `noun` (`documentGrant`, `planGrant`). */
export const grantsMock = (noun: string): object => ({
  [`with${nounCapitalised(noun)}Grant`]: async (
    _base: string,
    _input: string,
    init?: RequestInit,
  ) => init,
  [`held${nounCapitalised(noun)}Grant`]: () => null,
  [`seed${nounCapitalised(noun)}Grant`]: () => {},
  [`${noun}Grant`]: itemGrant,
  [`${noun}GrantRefusal`]: itemGrantRefusal,
  [`${noun}GrantRefusalDomains`]: itemGrantRefusalDomains,
});

export const index: Record<'recordOpen' | 'resolveShare' | 'createItem' | 'updateItem', Mock> = {
  recordOpen: vi.fn(async () => {}),
  resolveShare: vi.fn(),
  createItem: vi.fn(async (input: { id: string; title?: string }) => ({
    item: { id: input.id, title: input.title ?? '' },
    grant: { grant: 'g', level: 'edit', tabId: null, expiresAt: Date.now() + 600_000 },
  })),
  updateItem: vi.fn(async () => ({ item: {} })),
};
export const indexClientMock = (): object => ({ indexClient: index, INDEX_BASE: '/api/index' });

/** The next answers of `fetch`: `body` as JSON, 200 unless said. */
export function stubFetch(status: number, body: unknown = {}): void {
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      new Response(JSON.stringify(body), {
        status,
        headers: { 'Content-Type': 'application/json' },
      }),
    ),
  );
}

type SaveMeta = Bound<
  [ownerId: string, item: object, share?: null, opts?: { unload?: boolean }],
  Promise<void>
>;
type ImageRead = { shareCode?: string; [itemId: string]: string | undefined };

export type ApiClientBindings = {
  noun: string;
  /** The product's name at the index. */
  app: string;
  client: {
    apiCreateItem: Bound<[ownerId: string, item: object], Promise<unknown>>;
    apiLoadItem: (ownerId: string, id: string) => Promise<unknown>;
    apiSaveItemMeta: SaveMeta;
    apiLoadShared: (code: string, ownerId: string, id?: string) => Promise<unknown>;
    apiSharedTabs: (ownerId: string, id: string, signal?: AbortSignal) => Promise<unknown>;
    apiLoadTab: Bound<
      [ownerId: string, id: string, tabId: string, share: string | null, opts?: { open?: boolean }],
      Promise<TestTab | null>
    >;
    apiSaveTab: Bound<
      [ownerId: string, id: string, tab: TestTab, share?: null, opts?: { allowEmpty?: boolean }],
      Promise<unknown>
    >;
    apiDeleteTab: (
      ownerId: string,
      id: string,
      tabId: string,
      share?: string | null,
    ) => Promise<void>;
    setSessionSharePassword: (password: string | null) => void;
    setTokenProvider: Bound<[provide: (() => Promise<string | null>) | null], void>;
    apiHeaders: Bound<
      [ownerId: string, opts?: { body?: boolean; share?: string | null }],
      Promise<HeadersInit>
    >;
  };
  /** The product's picture calls, where it keeps any. */
  images?: {
    apiDeleteImage: (ownerId: string, id: string) => Promise<void>;
    apiListImages: (ownerId: string) => Promise<unknown>;
    apiUploadImage: Bound<[ownerId: string, file: object], Promise<unknown>>;
    apiFetchImageBlobUrl: Bound<
      [ownerId: string, id: string, read?: ImageRead],
      Promise<string | null>
    >;
    releaseImageBlobUrl: (url: string) => void;
    apiUnusedImages?: (ownerId: string, id: string, ids: string[]) => Promise<string[]>;
  };
  /** Confines the page to one item, where the product's client can be framed in a workbench. */
  setWorkbenchConfinement?: Bound<[to: object | null], void>;
  GUEST_TOKEN_STORAGE_KEY: string;
  /** Who says what a link opens: the index's grant, or the product's api. */
  opensLinkBy: 'grant' | 'api';
  /** What a create says it is for, and the index's words for it. */
  intent: { sent: object; words: string };
  /** The header an open is declared to the api in, where it is told and not the index. */
  openHeader?: string;
  /** What a failed metadata save is reported as. */
  metaAction: string;
  /** Whether the item keeps a speaker-notes deck in its metadata. */
  keepsDeck: boolean;
  /** Whether a table loads squared to its widest row. */
  squaresTables: boolean;
};
