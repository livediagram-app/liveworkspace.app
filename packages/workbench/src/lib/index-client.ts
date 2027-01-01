// The central index (liveworkspace/docs/specs/004-index/one-explorer-contracts.md), reached on this site's own origin: the router
// forwards `/api/index/*` to liveworkspace.app, so there is no CORS and no liveworkspace cookie. The person's Bearer
// is the account's access token when signed in, else the guest token (the product's `currentBearer`, through the `api` binding).
import { createIndexClient, type IndexClient } from '@liveworkspace/index-client';
import { API_BASE } from './api/base';
import { workbench } from '../bindings';
import { holdVisibleTimers } from './visible-timer';

export const INDEX_BASE = `${API_BASE}/index`;

export const indexClient: IndexClient = createIndexClient({
  baseUrl: INDEX_BASE,
  getToken: () => workbench.api.currentBearer(),
  // Someone out of the space their new files went to picks another as they make one (liveworkspace/docs/specs/003-accounts/
  // ending-a-space.md "The default space"). Fetched only then.
  pickSpace: async () => {
    // Nothing is loading while they choose: no "taking longer than usual" behind the question.
    const release = holdVisibleTimers();
    try {
      const [{ askDefaultSpace }, { explorerTeamsHost }] = await Promise.all([
        import('@liveworkspace/explorer/default-space'),
        import('./explorer-teams-host'),
      ]);
      return await askDefaultSpace(explorerTeamsHost);
    } finally {
      release();
    }
  },
});
