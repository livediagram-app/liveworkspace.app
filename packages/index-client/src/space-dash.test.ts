// A space's Dashboard's contract (space-dash.ts): the read's address, a count past the cap, and the event types every
// member may read.
import { describe, expect, it } from 'vitest';
import { createIndexClient } from './client';
import {
  isSpaceActivityType,
  SPACE_ACTIVITY_TYPES,
  SPACE_DASH_COUNT_CAP,
  spaceDashCount,
} from './space-dash';

describe('the space dashboard read', () => {
  it('asks /space-dash, a team’s with its id and My Work’s with none', async () => {
    const urls: string[] = [];
    const client = createIndexClient({
      getToken: () => 'tok',
      fetch: (async (input: RequestInfo | URL) => {
        urls.push(String(input));
        return Response.json({ items: { count: 0, more: false } });
      }) as typeof fetch,
    });
    await client.spaceDash({ team: 't 1' });
    await client.spaceDash();
    await client.spaceDash({ team: null });
    expect(urls).toEqual([
      '/api/index/space-dash?team=t+1',
      '/api/index/space-dash',
      '/api/index/space-dash',
    ]);
  });

  it('counts up to the cap and says there are more past it', () => {
    expect(spaceDashCount(3)).toEqual({ count: 3, more: false });
    expect(spaceDashCount(SPACE_DASH_COUNT_CAP)).toEqual({
      count: SPACE_DASH_COUNT_CAP,
      more: false,
    });
    expect(spaceDashCount(SPACE_DASH_COUNT_CAP + 1)).toEqual({
      count: SPACE_DASH_COUNT_CAP,
      more: true,
    });
  });

  it('shows what every member may read, never a visitor’s open or a team’s account events', () => {
    expect(SPACE_ACTIVITY_TYPES).toContain('edited');
    expect(isSpaceActivityType('commented')).toBe(true);
    expect(isSpaceActivityType('opened_by_visitor')).toBe(false);
    expect(isSpaceActivityType('copied_by_visitor')).toBe(false);
    expect(isSpaceActivityType('team_joined')).toBe(false);
    expect(isSpaceActivityType(7)).toBe(false);
  });
});
