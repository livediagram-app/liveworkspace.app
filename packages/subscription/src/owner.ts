// Who pays for an item (subscription.md "Who pays for an item"): its owner, written as the index writes a scope.

import { myWorkId } from '@liveworkspace/api-schema/my-work';

export type OwnerKind = 'person' | 'team';

/** `t:<spaceId>` for a space, a person's own included (`my_<accountId>`); `p:<accountId>` for a person, which means the
 *  space that is their own now. */
export type OwnerScope = `p:${string}` | `t:${string}`;

export type Owner = { kind: OwnerKind; id: string };

/** An organisation, which pays for its teams (liveworkspace/docs/specs/019-subscription/subscription.md
 *  "Organisations"): never an item's owner, only a payer, so kept apart from `OwnerScope`. */
export type OrganisationScope = `o:${string}`;

/** Whoever holds a subscription: a person, a team, or an organisation. */
export type PayerScope = OwnerScope | OrganisationScope;

export type Payer = { kind: OwnerKind | 'organisation'; id: string };

/** Ids are account and team ids: short, and never holding a character a scope or a URL would need escaped. */
const OWNER_ID = /^[A-Za-z0-9_-]{1,128}$/;

export function personScope(accountId: string): OwnerScope {
  return `p:${accountId}`;
}

export function teamScope(teamId: string): OwnerScope {
  return `t:${teamId}`;
}

/** A scope's parts, or null when it is not a well-formed owner scope. */
export function parseOwnerScope(value: unknown): Owner | null {
  if (typeof value !== 'string') return null;
  const kind = value.startsWith('p:') ? 'person' : value.startsWith('t:') ? 'team' : null;
  if (kind === null) return null;
  const id = value.slice(2);
  return OWNER_ID.test(id) ? { kind, id } : null;
}

export function isOwnerScope(value: unknown): value is OwnerScope {
  return parseOwnerScope(value) !== null;
}

export function organisationScope(organisationId: string): OrganisationScope {
  return `o:${organisationId}`;
}

/** An organisation scope's id, or null when the value is not one. */
export function organisationIdOf(value: unknown): string | null {
  if (typeof value !== 'string' || !value.startsWith('o:')) return null;
  const id = value.slice(2);
  return OWNER_ID.test(id) ? id : null;
}

/** A payer's parts: an owner's, or an organisation's; null when it is neither. */
export function parsePayerScope(value: unknown): Payer | null {
  const organisation = organisationIdOf(value);
  return organisation ? { kind: 'organisation', id: organisation } : parseOwnerScope(value);
}

export function isPayerScope(value: unknown): value is PayerScope {
  return parsePayerScope(value) !== null;
}

/** Whether two scopes name one space. `p:<x>` and `t:my_<x>` do: rows, answers and pages from before the account was
 *  converted (liveworkspace/docs/specs/003-accounts/own-space.md) say the first of the space made for x. */
export function sameSpace(a: string | null | undefined, b: string | null | undefined): boolean {
  const space = (scope: string) =>
    scope.startsWith('p:') ? teamScope(myWorkId(scope.slice(2))) : scope;
  return typeof a === 'string' && typeof b === 'string' && space(a) === space(b);
}
