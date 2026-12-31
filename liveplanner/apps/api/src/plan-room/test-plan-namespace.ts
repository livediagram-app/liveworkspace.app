// A PLAN_ROOM namespace for tests (docs/specs/015-api/api.md "Storage"): one real PlanRoom per name, each on its own
// in-memory SQLite, with the RPC calls the worker made. Not a `.test.ts` file, so vitest does not collect it; only
// tests import it.

import { roomNamespace, type StoredItem } from '@liveworkspace/api-core/testing/item-store-kit';
import type { Env } from '../types';
import { PlanRoom } from './plan-room';

export type Plan = StoredItem<PlanRoom>;

export function planNamespace(envOf: () => Env) {
  const { ns, items, calls, open } = roomNamespace(
    (state) => new PlanRoom(state as DurableObjectState, envOf()),
  );
  return { ns, plans: items, calls, open };
}
