// Who pays for an item (subscription.md "Who pays for an item"): its owner, written as the index writes a scope.

import type { PaidTier } from './prices';

export type OwnerKind = 'person' | 'team';

/** `p:<accountId>` for a person, `t:<teamId>` for a team. */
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

/** The tier an owner pays for when it pays: Pro for Teams for a team, Pro for a person (and for anything that is
 *  not an owner). Takes a scope as written, or one already parsed. */
export function paidTierOf(owner: string | Owner | Payer | null | undefined): PaidTier {
  const parsed = typeof owner === 'string' ? parsePayerScope(owner) : owner;
  // An organisation pays Pro for Teams for its teams.
  return parsed?.kind === 'team' || parsed?.kind === 'organisation' ? 'team' : 'pro';
}
