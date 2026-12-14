// docs/specs/011-theme/brand-kit.md "Which kit a document offers": a team's document offers its team's kit first, then
// the person's own; an unnamed team kit is called after its team, as the kit editor calls it; a guest is offered none.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

let token: string | null = null;
vi.mock('@/lib/api/core', () => ({ currentBearer: async () => token }));
const { forgetOfferedKits, offeredKits } = await import('./offered-kits');

const jwt = (claims: object) =>
  `h.${btoa(JSON.stringify(claims)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}.s`;
const kit = (name: string) => ({
  name,
  logos: { light: null, dark: null },
  colours: [{ name: 'Navy', hex: '#1e3a5f', role: 'primary' }],
  fonts: { heading: 'inter', body: 'inter' },
  startBranded: false,
});

beforeEach(() => {
  forgetOfferedKits();
  token = jwt({ teams: [{ id: 't1', name: 'Northwind' }] });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      Response.json({ kit: url.includes('/teams/') ? kit('') : kit('Mine'), canEdit: true }),
    ),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('the kits a document offers', () => {
  it('offers the team’s kit first, called after its team when unnamed, then the person’s own', async () => {
    const kits = await offeredKits('t1');
    expect(kits.map((k) => [k.owner, k.label])).toEqual([
      ['team', 'Northwind'],
      ['you', 'Mine'],
    ]);
  });

  it('offers only the person’s own kit outside a team, and none to a guest', async () => {
    expect((await offeredKits(null)).map((k) => k.owner)).toEqual(['you']);
    forgetOfferedKits();
    token = null;
    expect(await offeredKits('t1')).toEqual([]);
  });
});
