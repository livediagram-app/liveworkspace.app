// A space's names (subscription.md "Who pays for an item", and 003-accounts/own-space.md). Any space but a person's own is
// `t:<id>`, here and everywhere. A person's own is asked for two ways:
//
//   - `t:my_<x>`: the very space made for x, whoever's own it is now;
//   - `p:<x>`: the space that is x's own now (`own_spaces`), nearly always that same one.
//
// And the space made for x is kept one of two ways: under `p:<x>` until x's account is converted, `t:my_<x>` from then on.
// So a scope is never compared with a row's owner as it came. It is turned into the owner its rows are under inside the
// statement that uses it, so an account converted at that very moment is never read half way.

import { myWorkId } from '@liveworkspace/api-schema/my-work';
import { isGuestSpace, ownSpaceIdOf, type OwnClaim } from '@liveworkspace/api-schema/own-space';
import {
  isPayerScope,
  parseOwnerScope,
  personScope,
  teamScope,
  type OwnerScope,
  type PayerScope,
} from '@liveworkspace/subscription';

const IS_PERSON = (scope: string) => `substr(${scope}, 1, 2) = 'p:'`;
const IS_MADE = (scope: string) => `substr(${scope}, 1, 5) = 't:my_' AND length(${scope}) > 5`;
const CONVERTED = (person: string) =>
  `EXISTS (SELECT 1 FROM own_spaces WHERE person_id = ${person} AND converted_at IS NOT NULL)`;
const MADE_FOR = (scope: string) =>
  `CASE WHEN ${CONVERTED(`substr(${scope}, 6)`)} THEN ${scope} ELSE 'p:' || substr(${scope}, 6) END`;

/**
 * The owner the rows of a scope in a REQUEST are under, as SQL. `scope` is a column or a numbered bind. It costs one
 * primary-key read for a person's own space, and none for any other.
 */
export const namedSql = (scope: string) => `(CASE WHEN ${IS_PERSON(scope)}
  THEN COALESCE((SELECT CASE WHEN converted_at IS NULL AND space_id = 'my_' || person_id THEN ${scope}
    ELSE 't:' || space_id END FROM own_spaces WHERE person_id = substr(${scope}, 3)), ${scope})
  WHEN ${IS_MADE(scope)} THEN ${MADE_FOR(scope)} ELSE ${scope} END)`;

/**
 * The same for a scope written down EARLIER (a row's owner, a checkout's, a subscription's at Stripe): there `p:<x>` is the
 * space made for x, whichever is their own by now, so what was paid for never follows a person to another space.
 */
export const heldSql = (scope: string) => `(CASE WHEN ${IS_PERSON(scope)}
  THEN CASE WHEN ${CONVERTED(`substr(${scope}, 3)`)} THEN 't:my_' || substr(${scope}, 3) ELSE ${scope} END
  WHEN ${IS_MADE(scope)} THEN ${MADE_FOR(scope)} ELSE ${scope} END)`;

/** The id accounts knows a space by, for asking who is in it. */
export function spaceOfOwner(owner: OwnerScope): string {
  const { kind, id } = parseOwnerScope(owner)!;
  return kind === 'person' ? myWorkId(id) : id;
}

/** An owner as accounts knows it: a My Work put back, or not converted yet, by the space made for its person. */
export const atAccounts = (owner: PayerScope): PayerScope =>
  owner.startsWith('p:') ? teamScope(spaceOfOwner(owner as OwnerScope)) : owner;

/** Whether what `account` pays for is a payer's who can leave it, as SQL: not their own My Work, whose going is another
 *  matter (gone-owners.ts). One put back with another admin's card on it is. */
export const canLeaveSql = (owner: string, account: string) =>
  `(${owner} NOT LIKE 'p:%' OR substr(${owner}, 3) != ${account})`;

/** The scope a caller's own space is asked for by: `p:<x>`, looked up here, unless their token says it is another than the
 *  one made for them. Taken out of that one, their token may say so before this service has heard. */
export function ownScopeOf(caller: { userId: string; teams: readonly OwnClaim[] }): OwnerScope {
  const own = ownSpaceIdOf(caller.userId, caller.teams);
  return own === myWorkId(caller.userId) ? personScope(caller.userId) : teamScope(own);
}

/** Whether a scope is a guest's, or their space's: no plan, no meter and no checkout. */
const isGuests = (scope: PayerScope): boolean =>
  !scope.startsWith('o:') && isGuestSpace(spaceOfOwner(scope as OwnerScope));

/** The payer a request names, as it named it, or null for what is not one and for a guest. */
export const payerNamed = (value: unknown): PayerScope | null =>
  isPayerScope(value) && !isGuests(value) ? value : null;

/** `payerNamed` for a space only: an organisation owns nothing. */
export function ownerNamed(value: unknown): OwnerScope | null {
  const payer = payerNamed(value);
  return payer && !payer.startsWith('o:') ? (payer as OwnerScope) : null;
}

/** The owner the rows of a scope in a request are under now (`namedSql`). Which rules a space follows is read from this:
 *  `p:` is a My Work not converted yet, its owner's alone to pay for. */
export async function ownerOfNamed<S extends PayerScope>(db: D1Database, named: S): Promise<S> {
  // Any other space has the one name.
  if (!/^(?:p:|t:my_.)/.test(named)) return named;
  const row = await db
    .prepare(`SELECT ${namedSql('?1')} AS owner`)
    .bind(named)
    .first<{ owner: S }>();
  return row!.owner;
}
