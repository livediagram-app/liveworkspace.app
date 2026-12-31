import type { ApiClient } from '@liveworkspace/api-client';
import { describe, expect, it } from 'vitest';
import { spaceNamed } from './spaces';

const api = {
  json: async () => ({
    teams: [
      { id: 't1', name: 'Crew' },
      { id: 'my_user_bea', name: 'Bea’s Space' },
    ],
  }),
} as unknown as ApiClient;

describe('a space named by the person asking', () => {
  it('is their own by personal, by My Work, and by the id others know it by', async () => {
    for (const ref of ['personal', 'My Work'])
      expect(await spaceNamed(api, ref, 'ls')).toEqual({ id: 'personal', name: 'My Work' });
    expect(await spaceNamed(api, 'my_user_ada', 'ls')).toEqual({
      id: 'my_user_ada',
      name: 'My Work',
    });
  });

  it('is one they are in by its id or its name, somebody else’s own included, and refused otherwise', async () => {
    expect(await spaceNamed(api, 'my_user_bea', 'ls')).toMatchObject({ name: 'Bea’s Space' });
    expect(await spaceNamed(api, 'crew', 'ls')).toMatchObject({ id: 't1' });
    await expect(spaceNamed(api, 'my_notes', 'ls')).rejects.toMatchObject({ code: 'not_found' });
  });
});
