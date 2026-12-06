// The surfaces' way to the background (shared/rpc.ts): `rpc.home()`, `rpc.search({ q })`, …
import type { Handlers } from '../background/main';
import { createClient } from '../shared/rpc';

export const rpc = createClient<Handlers>();
