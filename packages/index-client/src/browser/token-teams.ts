// The teams an access token names (its `teams` claim, liveworkspace/docs/specs/003-accounts/accounts.md "Teams"), read without
// checking the signature: for the Explorer's team list. None for a guest or anything unreadable.
export type TokenTeam = { id: string; name: string };

type Claimed = { id?: unknown; name?: unknown; role?: unknown; own?: unknown };

function claimedTeams(token: string | null): Claimed[] {
  const part = token?.split('.')[1];
  if (!part) return [];
  try {
    // The payload is UTF-8: a team's name may hold any letter, which atob alone would garble.
    const binary = atob(part.replace(/-/g, '+').replace(/_/g, '/'));
    const claims = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))),
    ) as { teams?: unknown };
    return Array.isArray(claims.teams)
      ? claims.teams.filter((t): t is Claimed => typeof t === 'object' && t !== null)
      : [];
  } catch {
    return [];
  }
}

export function teamsOfToken(token: string | null): TokenTeam[] {
  return claimedTeams(token).flatMap(({ id, name, own }) =>
    // Their own space is no team of the list: it stands on its own there, as it always has.
    typeof id === 'string' && typeof name === 'string' && own !== true ? [{ id, name }] : [],
  );
}

/** The person's own space as their token names it (liveworkspace/docs/specs/003-accounts/own-space.md); null for a
 *  guest, and for an account whose My Work hasn't become one. */
export function ownSpaceOfToken(
  token: string | null,
): (TokenTeam & { role: 'admin' | 'member' }) | null {
  const own = claimedTeams(token).find((t) => t.own === true);
  if (typeof own?.id !== 'string' || typeof own.name !== 'string') return null;
  return { id: own.id, name: own.name, role: own.role === 'member' ? 'member' : 'admin' };
}
