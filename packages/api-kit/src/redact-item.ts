// What a reader who is not an item's owner is handed of it: the item's wire shape (each product's DTO) with the
// owner's credentials stripped, and the Community's and a tab-scoped link's narrower copies. Each product's api binds
// these over its own DTO (livediagram's and livehuddle's redact-document.ts); see each product's
// docs/specs/014-identity/auth-and-guest-access.md and docs/specs/015-api/public-api-and-tokens.md section 4.
//
// An item's `ownerId` is no business of a reader's: a guest's id is the same in every liveworkspace app, so it would
// tie the reader's view of this item to that guest everywhere else. `shareCode` is a credential too: it is the
// item's OLDEST share link, of any role, so a view-link visitor who received it held an edit link. A visitor always
// has their own code already (the one they arrived with), and only the owner manages links, so nobody else needs
// it. Every non-owner reader already behaves as though `ownerId` might be blank (the client reads it only to work
// out `isOwner`), so redacting changes what a non-owner RECEIVES, not what they can do.

import { myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { teamIdSeenBy, type OwnClaim } from '@liveworkspace/api-schema/own-space';

/** A caller's teams claim, as far as naming a space needs it. */
export type CallerTeams = readonly OwnClaim[] | null | undefined;

/** An item's space as `caller` is told of it: null for their own (@liveworkspace/api-schema own-space.ts), its id where
 *  they are in it. The id of the space made for a person names that person, so somebody outside it (a link visitor) is
 *  told of none, as before such a space had an id. */
function spaceTold(
  item: { ownerId: string; teamId: string | null },
  caller: string | null,
  teams: CallerTeams,
): string | null {
  const teamId = teamIdSeenBy(item, caller, teams);
  const inIt = teams?.some((team) => team.id === teamId) ?? false;
  return myWorkOwner(teamId) !== null && !inIt ? null : teamId;
}

/** What a request's grant says of its caller's reach, as far as naming a space needs it. */
type ReachGrant = { team: string | null; shareCode: string | null; sub: string };

/** The caller's claim with the space the request's grant let them in by, for somebody added to it since their token was
 *  minted. A grant a share link gave adds nothing: its visitor isn't one of the space's people. */
export function teamsWithGrant(
  teams: CallerTeams,
  grant: ReachGrant | null | undefined,
): CallerTeams {
  if (!grant || grant.team === null || grant.shareCode !== null || !grant.sub.startsWith('user_'))
    return teams;
  const id = grant.team;
  return teams?.some((team) => team.id === id) ? teams : [...(teams ?? []), { id }];
}

/** The item with its space as `caller` is told of it: what every answer that isn't redacted further (a create's) goes
 *  through. The item itself when that changes nothing. */
export function withSpaceTold<T extends { ownerId: string; teamId: string | null }>(
  item: T,
  caller: string | null,
  teams: CallerTeams,
): T {
  const teamId = spaceTold(item, caller, teams);
  return teamId === (item.teamId ?? null) ? item : { ...item, teamId };
}

/** The fields the reader redaction blanks. */
export type ReaderRedactable = {
  ownerId: string;
  teamId: string | null;
  shareCode: string | null;
  communityState?: unknown;
};

/**
 * The item untouched for its owner (`caller` is the request's resolved owner: account id, API-token owner, or the
 * guest header, the value the access gates compare against), and for everyone else, a null caller included, a copy
 * with `ownerId` blanked and `shareCode` and `communityState` nulled. Blank rather than absent so the wire type stays
 * `ownerId: string`; null is the type's existing "no link" value. `teams` is the caller's claim, for how they are told of
 * its space (`withSpaceTold`), its owner included.
 */
export function redactItemForReader<T extends ReaderRedactable>(
  item: T,
  caller: string | null,
  teams: CallerTeams,
): T {
  const told = withSpaceTold(item, caller, teams);
  return caller && caller === item.ownerId
    ? told
    : { ...told, ownerId: '', shareCode: null, communityState: null };
}

/** The fields the Community redaction drops. */
export type CommunityRedactable = {
  ownerName: string | null;
  ownerColor: string | null;
  folderId: string | null;
  source: string | null;
  tabs: readonly { connection?: unknown }[];
  // A slide deck's stored JSON (`{ decks: [{ slides }] }`), where an app has one.
  presentation?: string | null;
};

/**
 * A slide deck's stored JSON as a Community visitor reads it: every slide without its presenter notes (`notes`, and
 * livedocuments' and liveknowledge's `noteCards` they mirror), which are what the presenter means to say, not what
 * the item shows. A deck that does not read as one is none (null), never served unredacted. One pass over the
 * slides.
 */
export function presentationForCommunity(presentation: string | null): string | null {
  if (presentation === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(presentation);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const stored = parsed as { decks?: unknown };
  if (!Array.isArray(stored.decks)) return null;
  return JSON.stringify({
    ...stored,
    decks: stored.decks.map((deck: unknown) => {
      if (!deck || typeof deck !== 'object') return deck;
      const d = deck as { slides?: unknown };
      if (!Array.isArray(d.slides)) return deck;
      return {
        ...d,
        slides: d.slides.map((slide: unknown) => {
          if (!slide || typeof slide !== 'object') return slide;
          const { notes: _notes, noteCards: _cards, ...rest } = slide as Record<string, unknown>;
          return rest;
        }),
      };
    }),
  });
}

/**
 * A Community visitor's copy (each product's docs/specs/025-community/community.md), on top of the reader
 * redaction: the post names its author (or "Anonymous") itself, so the item carries nobody's name or colour, and
 * nothing about where it sits in its owner's library or came from. A connected tab keeps its name and loses its
 * connection (connected-tabs.md): a stranger is told of no other item. A slide deck keeps its slides without their
 * presenter notes (presentationForCommunity).
 */
export function redactItemForCommunity<T extends CommunityRedactable>(item: T): T {
  return {
    ...item,
    ownerName: null,
    ownerColor: null,
    folderId: null,
    source: null,
    ...(item.presentation !== undefined
      ? { presentation: presentationForCommunity(item.presentation) }
      : {}),
    tabs: item.tabs.map(({ connection: _connection, ...tab }) => tab),
  };
}

/** The fields the tab-scope redaction reads: the deck, and tabs with their place. */
export type ScopeRedactable = {
  presentation: string | null;
  tabs: readonly { id: string; orderIndex: number }[];
};

/**
 * A tab-scoped visitor's copy (each product's docs/specs/013-workspace/tab-scoped-share-links.md). Every other tab
 * keeps its id, its position and its item's id under `parentKey` (`documentId`, ...), so the bar can draw a "Not
 * shared" pill in place, and loses its name, folder and timestamp. The deck goes too: slides span tabs. `tabScope`
 * null (owner, team member, All-tabs link) returns the item as is.
 */
export function redactItemForScope<T extends ScopeRedactable>(
  item: T,
  tabScope: string | null,
  parentKey: keyof T['tabs'][number] & string,
): T {
  if (tabScope === null) return item;
  return {
    ...item,
    presentation: null,
    tabs: item.tabs.map((t) =>
      t.id === tabScope
        ? t
        : {
            id: t.id,
            [parentKey]: (t as Record<string, unknown>)[parentKey],
            name: '',
            orderIndex: t.orderIndex,
            updatedAt: 0,
            outOfScope: true,
          },
    ),
  };
}
