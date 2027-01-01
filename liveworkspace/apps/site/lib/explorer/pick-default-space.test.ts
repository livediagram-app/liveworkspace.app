// The Explorer page's question of where new files go (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The default
// space"), asked with the page's own account door.
import { expect, it, vi } from 'vitest';

const ask = vi.hoisted(() => vi.fn<(host: object) => Promise<boolean>>(async () => true));
vi.mock('@liveworkspace/explorer/default-space', () => ({ askDefaultSpace: ask }));
vi.mock('./token', () => ({ accountFetch: vi.fn() }));

import { pickDefaultSpace } from './pick-default-space';

it('asks with a host that can set one, and passes the answer on', async () => {
  expect(await pickDefaultSpace()).toBe(true);
  expect(ask.mock.calls[0]![0]).toHaveProperty('setDefaultSpace');
  ask.mockResolvedValueOnce(false);
  expect(await pickDefaultSpace()).toBe(false);
});
