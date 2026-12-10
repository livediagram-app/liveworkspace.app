import { describe, expect, it } from 'vitest';
import { createApiClient } from '@liveworkspace/api-client';
import { readTrash } from './trash';

// The Trash as `<noun> ls --trash` reads it: GET /trash, newest deleted first, each named by its library.

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 7);

const apiAnswering = (body: unknown) =>
  createApiClient({
    baseUrl: 'https://host.test/api',
    headers: () => ({}),
    fetch: async () => Response.json(body),
  });

describe('readTrash', () => {
  it('lists newest deleted first, a team item by its team, with the days until it is purged', async () => {
    const rows = await readTrash(
      apiAnswering({
        trash: [
          {
            id: 'a',
            name: 'Old',
            teamId: null,
            teamName: null,
            trashedAt: NOW - 3 * DAY,
            purgeAt: NOW + 27 * DAY,
          },
          {
            id: 'b',
            name: 'Team map',
            teamId: 't',
            teamName: 'Platform',
            trashedAt: NOW - DAY,
            purgeAt: null,
          },
          { id: 'c', name: 'Left team', teamId: 't2', teamName: null, trashedAt: NOW - 2 * DAY },
        ],
      }),
      NOW,
    );
    expect(rows.map((r) => [r.id, r.library])).toEqual([
      ['b', 'Platform'],
      ['c', 'team'],
      ['a', 'personal'],
    ]);
    expect(rows[2]!.purgesIn).toMatch(/27 days/);
  });

  it('answers an empty list when the host sends no trash', async () => {
    expect(await readTrash(apiAnswering({}), NOW)).toEqual([]);
  });
});
