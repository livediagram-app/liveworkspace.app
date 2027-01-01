// The editor's index client asks where new files go (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The default
// space") when the index says the person is out of the space theirs went to.
import { afterEach, expect, it, vi } from 'vitest';

const ask = vi.hoisted(() => vi.fn<(host: unknown) => Promise<boolean>>());
vi.mock('@liveworkspace/explorer/default-space', () => ({ askDefaultSpace: ask }));
vi.mock('./explorer-teams-host', () => ({ explorerTeamsHost: { name: 'teams' } }));
vi.mock('./workbench-host', async (original) => ({
  ...(await original<object>()),
  workbench: { api: { currentBearer: async () => 'token' } },
}));

import { indexClient } from './index-client';

afterEach(() => vi.unstubAllGlobals());

it('asks with the page’s own teams, and makes the file once they have picked', async () => {
  const answers = [
    Response.json({ error: 'pick_default_space' }, { status: 409 }),
    Response.json({ item: { id: 'i1' }, grant: { grant: 'g' } }),
  ];
  const fetch = vi.fn(async () => answers.shift()!);
  vi.stubGlobal('fetch', fetch);
  ask.mockResolvedValue(true);
  expect((await indexClient.createItem({ app: 'liveplanner' })).item.id).toBe('i1');
  expect(ask).toHaveBeenCalledWith({ name: 'teams' });
  expect(fetch).toHaveBeenCalledTimes(2);
});
