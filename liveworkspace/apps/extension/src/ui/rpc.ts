// The surfaces' way to the background (shared/rpc.ts): `rpc.home()`, `rpc.search({ q })`, …
// A background older than the page restarts the extension from here when it can't itself (shared/stale.ts).
import type { Handlers } from '../background/main';
import { createClient } from '../shared/rpc';
import { createReloadForUnknown } from '../shared/stale';

export const rpc = createClient<Handlers>(undefined, { onStale: createReloadForUnknown() });
