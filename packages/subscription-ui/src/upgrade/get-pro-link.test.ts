// The Free Plan badge's link to the pricing page (liveworkspace/docs/specs/019-subscription/subscription.md "The Free
// Plan badge leads to upgrading"): the space's id in the address, and what reads it back.
import { describe, expect, it } from 'vitest';
import { spacesOf } from '../spaces';
import { GARDEN, ME, meResponse, SIDE, team } from '../testing';
import { askedSpace, getProHref, readGetPro, withoutGetPro } from './get-pro-link';

const PRICING = 'https://www.liveworkspace.app/pricing';
const spaces = spacesOf(
  meResponse({ teams: [team(GARDEN, 'Garden', 'member'), team(SIDE, 'Side', 'admin')] }),
);

describe('getProHref', () => {
  it('asks for Choose a Space, on the space given', () => {
    expect(getProHref(PRICING)).toBe(`${PRICING}?get-pro=1`);
    expect(getProHref(PRICING, 'team_garden')).toBe(`${PRICING}?get-pro=1&space=team_garden`);
    expect(getProHref('/pricing', null)).toBe('/pricing?get-pro=1&space=mine');
  });

  it('encodes whatever it is given, so nothing can add to the address', () => {
    const href = getProHref('/pricing', 'a&return=//evil.example#x');
    expect(readGetPro(new URL(href, PRICING).search)).toEqual({
      asked: true,
      space: 'a&return=//evil.example#x',
    });
    expect(new URL(href, PRICING).searchParams.has('return')).toBe(false);
  });
});

describe('readGetPro', () => {
  it('reads a space only beside the ask, and drops one too long to be an id', () => {
    expect(readGetPro('?get-pro=1&space=mine')).toEqual({ asked: true, space: 'mine' });
    expect(readGetPro('?get-pro=1')).toEqual({ asked: true, space: null });
    expect(readGetPro('?space=mine')).toEqual({ asked: false, space: null });
    expect(readGetPro(`?get-pro=1&space=${'x'.repeat(201)}`)).toEqual({ asked: true, space: null });
  });
});

describe('askedSpace', () => {
  it('picks from the person’s own spaces, and nothing for any other', () => {
    expect(askedSpace(spaces, 'mine')?.owner).toBe(ME);
    expect(askedSpace(spaces, 'team_garden')?.owner).toBe(GARDEN);
    for (const other of ['team_secret', '', null, 'Garden', GARDEN])
      expect(askedSpace(spaces, other)).toBeNull();
  });
});

describe('withoutGetPro', () => {
  it('takes both words off and keeps the rest', () => {
    expect(withoutGetPro(`${PRICING}?currency=USD&get-pro=1&space=mine#pro`)).toBe(
      `${PRICING}?currency=USD#pro`,
    );
    expect(withoutGetPro(`${PRICING}?currency=USD`)).toBeNull();
  });
});
