// The pricing page's address with Choose a Space open, and a space picked in it (liveworkspace/docs/specs/
// 019-subscription/subscription.md "The Free Plan badge leads to upgrading", "The pricing page"): written by the Free
// Plan badge, read by the page's Get Pro. The space goes by its id, never its name.
import type { Space } from '../spaces';

const GET_PRO_PARAM = 'get-pro';
const SPACE_PARAM = 'space';
/** My Work in the address: a person has one, so it needs no id. */
const MINE = 'mine';
/** No space's id is longer: anything past it is dropped, not carried through signing in. */
const LONGEST_ID = 200;

/** `pricingHref` with Choose a Space open: on a team, on My Work (`null`), or on Get Pro's own first choice. */
export function getProHref(pricingHref: string, teamId?: string | null): string {
  const query = new URLSearchParams({ [GET_PRO_PARAM]: '1' });
  if (teamId !== undefined) query.set(SPACE_PARAM, teamId ?? MINE);
  return `${pricingHref}?${query}`;
}

/** What an address asks of the pricing page: Choose a Space open, and the space it names (unchecked). */
export function readGetPro(search: string): { asked: boolean; space: string | null } {
  const query = new URLSearchParams(search);
  const asked = query.has(GET_PRO_PARAM);
  const space = asked ? query.get(SPACE_PARAM) : null;
  return { asked, space: space && space.length <= LONGEST_ID ? space : null };
}

/** The space an address named, only ever one of the person's own; null for any other, whether or not it exists. */
export function askedSpace(spaces: readonly Space[], asked: string | null): Space | null {
  return spaces.find((space) => (space.teamId ?? MINE) === asked) ?? null;
}

/** `href` with the ask taken off, or null where it carries none. */
export function withoutGetPro(href: string): string | null {
  const url = new URL(href);
  if (!url.searchParams.has(GET_PRO_PARAM)) return null;
  url.searchParams.delete(GET_PRO_PARAM);
  url.searchParams.delete(SPACE_PARAM);
  return url.href;
}
