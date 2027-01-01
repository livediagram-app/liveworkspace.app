// What the suites every product's api runs are handed by a product: its handlers and test kits, typed by what a
// suite reads of them.

import type { DatabaseSync } from 'node:sqlite';
import type { ItemGrant } from '@liveworkspace/index-app';

/** A product's function as a suite calls it: checked both ways round (as a method's parameters are), so a product's
 *  own narrower parameter types bind to it. */
export type Bound<A extends unknown[], R> = { call(this: void, ...args: A): R }['call'];

/** A product's nouns: the item's word, as its ids, routes and answers carry it (`document`, `site`),
 *  and its word in the store, where that differs (a project's rows are a `plan`'s). */
export type ItemNoun = { item: string; store?: string };

/** A product's item store over node:sqlite (its test-sqlite-d1.ts). */
export type SqliteD1 = {
  env: object;
  sql: DatabaseSync;
  flush: () => Promise<void>;
};

/** A stored element, as the suites build one: the product's own fields are its own. */
export type TestElement = { id: string; type: string; [field: string]: unknown };

/** A stored tab, as the suites build one and read one back. */
export type TestTab = {
  id: string;
  name: string;
  elements: TestElement[];
  [field: string]: unknown;
};

/** A Worker's bindings, as a test makes them up. */
export type TestEnv = object;

/** What a test request may say (each product's routes/test-route-context.ts). */
export type TestRouteOptions = {
  owner?: string | null;
  accountUserId?: string | null;
  verifiedUserId?: string | null;
  accountEmail?: string | null;
  token?: { id: string; name?: string | null; readOnly?: boolean; expiresAt?: number } | null;
  workbench?: unknown;
  body?: unknown;
  rawBody?: string;
  headers?: Record<string, string>;
  teams?: { id: string; name: string; role: string }[] | null;
  grant?: ItemGrant | null;
  env?: object;
  waitUntil?: (promise: Promise<unknown>) => void;
};

/** The product's route context builder and its item routes. */
export type RouteBindings = {
  makeTestRouteContext: Bound<[method: string, path: string, opts?: TestRouteOptions], object>;
  handleItems: Bound<[ctx: unknown], Promise<Response>>;
};

export type StoreBinding = { sqliteD1: Bound<[base?: object], SqliteD1> };

/** The api's Worker, its front door included. */
export type TestWorker = { fetch: Bound<[request: Request, env: TestEnv], Promise<Response>> };

/** A route's context, as a test reads back what a front door handed the route it stubbed. */
export type ReachedContext = {
  owner?: unknown;
  accountUserId: unknown;
  verifiedUserId: unknown;
  token: unknown;
  workbench: unknown;
  resolveOwner: () => string | null;
  request: Request;
  env: object;
};

/** The CPU clock and its budgets (`@liveworkspace/vitest-config/cpu-time`), for a suite with a speed budget. A product
 *  hands them in here; a suite may also import them itself. `vitest-budgets` follows a test file's imports, so either
 *  way the file reruns without coverage, where a budget holds (docs/ci.md "Speed budgets"). */
export type CpuClock = { cpuNowMs: () => number; cpuBudgetMs: (ms: number) => number };
