import type { Bound } from './bindings';

/** A product's record and tab factories and in-memory backend (its offline-test-utils.ts), as a suite calls them. */
export type OfflineTestKit<Rec extends StoredRecord> = {
  testRecord: Bound<[over?: object], Rec>;
  testTab: Bound<[id: string, over?: object], object>;
  memBackend: () => SuiteBackend<Rec>;
};
/** What a suite reads of a stored record: its own fields are the product's. */
export type StoredRecord = {
  id: string;
  name: string;
  savedAt: number;
  tabs: { id: string; name: string }[];
  opens?: unknown;
  trashedAt?: number;
};
export type SuiteBackend<Rec extends StoredRecord> = {
  get: (id: string) => Promise<Rec | undefined>;
  put: Bound<[rec: Rec], Promise<void>>;
  delete: (id: string) => Promise<void>;
  all: () => Promise<Rec[]>;
  has: (id: string) => Promise<boolean>;
  update: Bound<[id: string, change: (rec: Rec | undefined) => unknown], Promise<void>>;
};
