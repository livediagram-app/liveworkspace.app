import { afterEach, describe, expect, it } from 'vitest';
import { forgetSpaces, sayTokenOwnSpace } from '@liveworkspace/ui/own-space';
import { formatPrice, priceList, PRICES } from '@liveworkspace/subscription';
import { initialSpace, myWorkSpace, spaceLine, spacesOf } from './spaces';
import { GARDEN, ME, meResponse, personal, SIDE, team } from './testing';

// subscription.md "The pricing page", Choose a Space: one list, one set of rules.
const prices = priceList('GBP');
const cost = (members: number) => formatPrice(PRICES.GBP * members, 'GBP');
const lines = (me: Parameters<typeof spacesOf>[0]) =>
  spacesOf(me).map((space) => `${space.name}: ${spaceLine(space, prices)}`);

describe('the spaces Pro lists', () => {
  it('puts My Work first, each with its members and price from one member up', () => {
    const me = meResponse({
      teams: [
        team(GARDEN, 'Garden', 'admin', 'free', { members: 8 }),
        team(SIDE, 'Pair', 'admin', 'free', { members: 1 }),
        team('t:team_c', 'Theirs', 'member', 'free', { members: 4 }),
        team('t:team_d', 'Paid', 'admin', 'pro'),
      ],
    });
    expect(lines(me)).toEqual([
      `My Work: Just you, ${cost(1)} a month`,
      `Garden: 8 members, ${cost(8)} a month`,
      `Pair: 1 member, ${cost(1)} a month`,
      'Theirs: 4 members. Only an admin can subscribe',
      'Paid: Already on Pro',
    ]);
  });

  it('counts the people in a shared My Work', () => {
    const me = meResponse({ personal: personal('free', { members: 3 }) });
    expect(lines(me)).toEqual([`My Work: 3 members, ${cost(3)} a month`]);
    expect(spaceLine(myWorkSpace(me), null)).toBe('3 members');
  });

  it('starts on the space asked for, else My Work, else the first the person can subscribe', () => {
    const teams = [
      team('t:team_c', 'Theirs', 'member'),
      team(GARDEN, 'Garden', 'admin', 'pro'),
      team(SIDE, 'Side', 'admin'),
    ];
    const free = spacesOf(meResponse({ teams }));
    expect(initialSpace(free)?.owner).toBe(ME);
    expect(initialSpace(free, GARDEN)?.owner).toBe(GARDEN);
    expect(initialSpace(free, 't:team_gone')?.owner).toBe(ME);
    const pro = spacesOf(meResponse({ personal: personal('pro'), teams }));
    expect(initialSpace(pro)?.owner).toBe(SIDE);
    expect(initialSpace(spacesOf(meResponse({ personal: personal('pro') })))?.owner).toBe(ME);
  });
});

describe('the person’s own space by name', () => {
  afterEach(forgetSpaces);

  it('is what the page knows it as, else what the service says, else My Work', () => {
    const named = (over = {}) => myWorkSpace(meResponse({ personal: { ...personal(), ...over } }));
    expect(named()).toMatchObject({ name: 'My Work', admin: true });
    expect(named({ name: 'Ada’s Space', role: 'member' })).toMatchObject({
      name: 'Ada’s Space',
      admin: false,
    });
    // Renamed on this page: the service's answer is older.
    sayTokenOwnSpace({ id: 'my_user_ada', name: 'Studio', role: 'admin' });
    expect(named({ name: 'Ada’s Space', role: 'admin' }).name).toBe('Studio');
  });
});
