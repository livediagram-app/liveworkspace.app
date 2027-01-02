// Who is asking (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Reaching the index"):
//   - a person, by an accounts access token or a guest token, checked offline against accounts' keys;
//   - an app's server acting for an account it checked itself (an API token's), by its key, X-Index-App and
//     X-Index-Person: that account, for that app's items only;
//   - a link visitor, by a share code (and its password), with or without a person;
//   - an app's server, by its key and X-Index-App (and livediagram's, for the migration's handoff, naming a guest or
//     an account in X-Index-Person: handoffPersonOf);
//   - accounts, by the merge key: its own internal calls, and acting for an account it checked itself (a workbench's
//     token) as an app's server does, for the app X-Index-App names;
//   - an app's server or accounts acting for a guest (a live embed's ticket and view session), on one item's grant
//     alone;
//   - the Google Drive sync's service, by its key, X-Index-App: drive, X-Index-Person: the admin who connected it and
//     X-Index-Drive-Team: the space, for that space's items and folders only, in every app (liveworkspace/docs/specs/005-drive/drive.md "Contracts > The index");
//   - the data export's service, by its key, X-Index-App: export and X-Index-Person: that account, listing their
//     personal items, or one team's they administer (X-Index-Teams), in every app
//     (liveworkspace/docs/specs/003-accounts/data-export.md "Contracts > The index").

import { myWorkId, myWorkOwner } from '@liveworkspace/api-schema/my-work';
import { otherSpaces } from '@liveworkspace/api-schema/own-space';
import { matchesServiceKey, serviceKeys } from '@liveworkspace/api-kit/service-keys';
import { createPersonVerifier } from '@liveworkspace/auth-client';
import {
  DELEGATED_TEAMS_MAX,
  INDEX_APP_HEADER,
  INDEX_FILES_HEADER,
  INDEX_PERSON_HEADER,
  INDEX_TEAMS_HEADER,
  INDEX_DRIVE_TEAM_HEADER,
  isApp,
  SHARE_CODE_HEADER,
  SHARE_PASSWORD_HEADER,
  type App,
} from '@liveworkspace/index-client';
import { isId, isShareCode } from './codec';
import { codeVisitorOf, guessVisitorOf } from './share-guesses';
import { accountsUrl, appKeys, audiences, type Env } from './env';
import { ownSpaceRow } from './own-spaces';

export type Person = {
  id: string;
  kind: 'account' | 'guest';
  // The spaces the person has joined beside their own, from their token's claim. A guest has none.
  teams: string[];
  // Their own space (own-spaces.ts), once it is an ordinary one they are in: from their token's claim, or, for an app
  // acting for them, the index's own record of it. Absent, their work is in the old form alone.
  own?: string;
  // Each joined team's name, by id, as the token's claim gives it: what a team item's Share dialog calls its team
  // (sharing.ts GET). Absent where the token names no names (a guest, a delegated person).
  teamNames?: Readonly<Record<string, string>>;
  // The account's email address, lower-cased, only when its access token says accounts verified it
  // (`email_verified`): what a share's email domains are checked against (share-sign-in.ts). Absent for a guest, a
  // delegated account (an app acting for an API token's) and the Drive mirror's and export's.
  email?: string | null;
  // Set when an app's server acts for the person: only that app's items are theirs to reach here.
  app?: App;
  // Set when a space's Google Drive sync acts as the admin who connected it (drive.md "Contracts > The index"), and which
  // space: its items (any app's), folders and Trash only, read and never written. `teams` is that one space.
  drive?: true;
  driveSpace?: string;
  // Set when the data export's service acts for the person: it lists one scope's items alone, their personal items
  // or the one team in `teams` (accounts checked they administer it), never one shared with them.
  export?: true;
  // Set when an app's server (or accounts) acts for a guest: only `POST /items/:id/grant` answers them, for a live
  // embed's ticket and session (one-explorer-contracts.md "Reaching the index").
  grantOnly?: true;
  // The caller said it knows what a file is (INDEX_FILES_HEADER): its lists hold files too.
  files?: true;
  // The browser the person's own token came from (one-explorer-contracts.md "Offline pointers"): a guest's id (one per
  // browser), else the accounts session the access token was minted under (`sid`). Absent for a token with no session
  // and whenever a service acts for the person.
  browser?: string;
};

// Whether a grant-only caller's request is the one route it may make: `POST /items/:id/grant`.
export const isGrantRoute = (method: string, segments: readonly string[]): boolean =>
  method === 'POST' && segments.length === 3 && segments[0] === 'items' && segments[2] === 'grant';

// `visitor`: the network a password guess is counted against (share-guesses.ts), null when the request can't say.
// `codeVisitor`: who a wrong code counts against, null for no one.
export type ShareCredentials = {
  code: string;
  password: string | null;
  visitor: string | null;
  codeVisitor: string | null;
};

export type Caller = { person: Person | null; share: ShareCredentials | null };

type Verify = ReturnType<typeof createPersonVerifier>;

// One verifier per issuer and audience list for the life of the isolate: it caches accounts' key set.
const verifiers = new Map<string, Verify>();

function verifierFor(env: Env): Verify | null {
  const list = audiences(env);
  if (list.length === 0) return null;
  const issuer = `${accountsUrl(env)}/api/auth`;
  const key = `${issuer} ${list.join(',')}`;
  let verify = verifiers.get(key);
  if (!verify) {
    verify = createPersonVerifier({ issuer, audience: list, keysFrom: env.ACCOUNTS });
    verifiers.set(key, verify);
  }
  return verify;
}

const bearerOf = (request: Request): string | null =>
  request.headers.get('Authorization')?.match(/^Bearer\s+(\S+)$/i)?.[1] ?? null;

// The person a request's bearer token names, or null for none (or one that doesn't check out).
async function personOf(request: Request, env: Env): Promise<Person | null> {
  const token = bearerOf(request);
  if (!token) return null;
  const verify = verifierFor(env);
  if (!verify) return null;
  const claims = await verify(token);
  if (!claims) return null;
  if (claims.kind === 'guest')
    return {
      id: claims.guestId,
      kind: 'guest',
      teams: [],
      own: myWorkId(claims.guestId),
      browser: claims.guestId,
    };
  const own = (claims.teams ?? []).find((team) => team.own)?.id;
  return {
    id: claims.userId,
    kind: 'account',
    ...(claims.sessionId ? { browser: claims.sessionId } : {}),
    teams: otherSpaces(claims.teams).map((team) => team.id),
    ...(own ? { own } : {}),
    teamNames: Object.fromEntries(
      (claims.teams ?? []).flatMap((team) => (team.name ? [[team.id, team.name]] : [])),
    ),
    email: claims.emailVerified && claims.email ? claims.email.toLowerCase() : null,
  };
}

function shareOf(request: Request, env: Env, person: Person | null): ShareCredentials | null {
  const code = request.headers.get(SHARE_CODE_HEADER);
  if (!isShareCode(code)) return null;
  const password = request.headers.get(SHARE_PASSWORD_HEADER);
  return {
    code: code.toUpperCase(),
    password: password || null,
    visitor: guessVisitorOf(request, env),
    codeVisitor: codeVisitorOf(request, env, person),
  };
}

// What the Drive mirror's service names itself in X-Index-App when it acts for a person.
const DRIVE_DELEGATE = 'drive';

// What the data export's service names itself in X-Index-App when it acts for a person.
const EXPORT_DELEGATE = 'export';

// The account an app's server acts for, or null when the request names none. A request that names one without
// the app's key, or names a guest or a malformed id, is refused rather than read as nobody. The Drive mirror's
// service naming a guest is `guest` (403): its key is right, the person can't be mirrored.
async function delegatedPersonOf(
  request: Request,
  env: Env,
): Promise<Person | null | 'refused' | 'guest'> {
  const personId = request.headers.get(INDEX_PERSON_HEADER);
  if (personId === null) return null;
  if (request.headers.get(INDEX_APP_HEADER) === DRIVE_DELEGATE) {
    if (!(await isDriveCaller(request, env))) return 'refused';
    if (personId.startsWith('guest_')) return 'guest';
    if (!isId(personId) || personId.includes(':')) return 'refused';
    // X-Index-Drive-Team: the space (a My Work's `my_<accountId>` too) whose sync it is, read as the admin who connected
    // it (the service checks before each pass that they still run it). A sync is always a space's, so none named is
    // refused. X-Index-Teams is ignored.
    const space = (request.headers.get(INDEX_DRIVE_TEAM_HEADER) ?? '').trim();
    if (!isId(space) || space.includes(',') || space.includes(':')) return 'refused';
    return { id: personId, kind: 'account', teams: [space], drive: true, driveSpace: space };
  }
  if (request.headers.get(INDEX_APP_HEADER) === EXPORT_DELEGATE) {
    if (!(await isExportCaller(request, env))) return 'refused';
    if (personId.startsWith('guest_')) return 'guest';
    if (!isId(personId) || personId.includes(':')) return 'refused';
    // One team at most: the export's scope is one space.
    const named = (request.headers.get(INDEX_TEAMS_HEADER) ?? '').trim();
    if (named !== '' && (!isId(named) || named.includes(','))) return 'refused';
    if (!named) return { ...(await withOwn(env, personId)), teams: [], export: true };
    // A My Work still in the old form is in its owner's own export alone.
    const whose = myWorkOwner(named);
    if (whose !== null && !(await ownSpaceRow(env, whose))) return 'refused';
    return { id: personId, kind: 'account', teams: [named], export: true };
  }
  // The app's own key, or accounts' (its workbench service acting for a token's account on one app's items,
  // liveworkspace/docs/specs/011-workbench/workbench.md).
  const app = (await callerApp(request, env)) ?? (await mergeDelegateApp(request, env));
  if (!app) return 'refused';
  // A guest on the grant alone (one-explorer-contracts.md "Reaching the index"): a live embed's ticket, which accounts
  // mints on the guest's own token, and its view session, which the target app serves. `grantOnly` keeps every other
  // route from them (index.ts); a guest has no teams, so X-Index-Teams is ignored.
  if (personId.startsWith('guest_')) {
    if (!GUEST_ID.test(personId)) return 'refused';
    return {
      id: personId,
      kind: 'guest',
      teams: [],
      own: myWorkId(personId),
      app,
      grantOnly: true,
    };
  }
  // Otherwise an account: a guest has no API token, and a link visitor is no person.
  if (!isId(personId) || personId.includes(':')) return 'refused';
  const teams = (request.headers.get(INDEX_TEAMS_HEADER) ?? '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  if (teams.length > DELEGATED_TEAMS_MAX || !teams.every(isId)) return 'refused';
  const person = await withOwn(env, personId);
  return { ...person, teams: teams.filter((id) => id !== person.own), app };
}

// An account a service acts for, with its own space as the index has it: the service may know nothing of it, and what
// the person has there is theirs all the same. Someone taken out of theirs is moved to their new one as accounts tells us,
// at once, and from its cron within 15 minutes if that call is lost: as long as a token minted before may go on.
async function withOwn(env: Env, personId: string): Promise<Pick<Person, 'id' | 'kind' | 'own'>> {
  const held = await ownSpaceRow(env, personId);
  return { id: personId, kind: 'account', ...(held ? { own: held.space_id } : {}) };
}

// The caller, null for a refused delegate (401), or `guest` for the Drive mirror naming a guest (403).
export async function callerOf(request: Request, env: Env): Promise<Caller | null | 'guest'> {
  const caller = await namedCaller(request, env);
  if (caller && caller !== 'guest' && caller.person && request.headers.has(INDEX_FILES_HEADER))
    caller.person.files = true;
  return caller;
}

async function namedCaller(request: Request, env: Env): Promise<Caller | null | 'guest'> {
  const delegated = await delegatedPersonOf(request, env);
  if (delegated === 'refused') return null;
  if (delegated === 'guest') return 'guest';
  // Neither the mirror nor the export ever comes in through a link.
  if (delegated?.drive || delegated?.export) return { person: delegated, share: null };
  const person = delegated ?? (await personOf(request, env));
  return { person, share: shareOf(request, env, person) };
}

// The app this request speaks for, or null when it doesn't carry that app's key.
export async function callerApp(request: Request, env: Env): Promise<App | null> {
  const app = request.headers.get(INDEX_APP_HEADER);
  if (!isApp(app)) return null;
  return (await matchesServiceKey(bearerOf(request), appKeys(env, app))) ? app : null;
}

// The app accounts names when it acts for a person with its merge key, or null for a request that isn't that.
async function mergeDelegateApp(request: Request, env: Env): Promise<App | null> {
  const app = request.headers.get(INDEX_APP_HEADER);
  if (!isApp(app)) return null;
  return (await isMergeCaller(request, env)) ? app : null;
}

// A new guest's id, as accounts mints it: `guest_` and a lowercase UUID.
const GUEST_ID = /^guest_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// The person livediagram's api hands a migration part off for (migration-handoff.ts), from X-Index-Person: an
// account, or on that route alone a guest, since a browser's Local only documents are usually a guest's. The
// caller has already been checked for an app's key; X-Index-Teams is ignored (the item goes in no team). Null for
// a missing or malformed id.
export function handoffPersonOf(request: Request): string | null {
  const personId = request.headers.get(INDEX_PERSON_HEADER);
  if (!isId(personId) || personId.includes(':')) return null;
  if (personId.startsWith('guest_')) return GUEST_ID.test(personId) ? personId : null;
  return personId;
}

// Whether a request carries the Drive mirror's key (INDEX_KEY_DRIVE).
export async function isDriveCaller(request: Request, env: Env): Promise<boolean> {
  return matchesServiceKey(bearerOf(request), serviceKeys(env, 'INDEX_KEY_DRIVE'));
}

// Whether a request carries the data export service's key (INDEX_KEY_EXPORT).
export async function isExportCaller(request: Request, env: Env): Promise<boolean> {
  return matchesServiceKey(bearerOf(request), serviceKeys(env, 'INDEX_KEY_EXPORT'));
}

// Whether a request carries the media service's key (INDEX_KEY_MEDIA).
export async function isMediaCaller(request: Request, env: Env): Promise<boolean> {
  return matchesServiceKey(bearerOf(request), serviceKeys(env, 'INDEX_KEY_MEDIA'));
}

// Whether a request carries accounts' key (MERGE_KEY).
export async function isMergeCaller(request: Request, env: Env): Promise<boolean> {
  return matchesServiceKey(bearerOf(request), serviceKeys(env, 'MERGE_KEY'));
}

/** Whether a space's Google Drive sync, acting as `person`, reaches this item or folder row: only one in that space (what
 *  an owner archived is in none). Anyone else reaches it as their access says (true here). */
export function driveReaches(
  person: Person | null | undefined,
  row: { team_id: string | null; owner_id: string; archived_at?: number | null },
): boolean {
  if (!person?.driveSpace) return true;
  if (row.team_id !== null) return row.team_id === person.driveSpace;
  return (row.archived_at ?? null) === null && myWorkOwner(person.driveSpace) === row.owner_id;
}

// The scope what a person made alone is in until they are converted (own-spaces.ts): the old form of their own space.
export const personalScope = (personId: string) => `p:${personId}`;
// A space's scope, as a row in it stores.
export const teamScope = (teamId: string) => `t:${teamId}`;
export const scopeOf = (ownerId: string, teamId: string | null) =>
  teamId ? teamScope(teamId) : personalScope(ownerId);

/** Every scope a space's rows can be in: its own, and for one made for a person, the old form of what was theirs. */
export function spaceScopes(spaceId: string): string[] {
  const whose = myWorkOwner(spaceId);
  return whose === null ? [teamScope(spaceId)] : [personalScope(whose), teamScope(spaceId)];
}

/** The scopes of a person's own space, whichever form it is in. */
export const ownLiveScopes = (person: Pick<Person, 'id' | 'own'>): string[] => [
  ...new Set([personalScope(person.id), ...(person.own ? spaceScopes(person.own) : [])]),
];

/** The id of a person's own space, by which everyone else in it names it. */
export const ownSpaceOf = (person: Pick<Person, 'id' | 'own'>): string =>
  person.own ?? myWorkId(person.id);

/** Every space a person is in, their own first. */
export const spacesIn = (person: Pick<Person, 'own' | 'teams'>): string[] =>
  person.own ? [person.own, ...person.teams] : person.teams;

// Where a space's archived items live (blueprints/archive.md "Which Archive"): `a:` before the space's own scope
// (`a:t:<team>`, `a:p:<owner>`), so no live list reaches them; the Archive, Search and the Trash read it beside the
// space's. Everyone in the space reaches what is there.
export const archiveScopeOf = (spaceScope: string) => `a:${spaceScope}`;
// What an owner archived before each space had an Archive, and what a deleted space gave back still archived: theirs
// alone, whoever else is in their My Work, until they bring it back. No id holds a `:`, so it is never a space's.
export const privateArchiveScope = (ownerId: string) => `a:${ownerId}`;

export function scopesOf(person: Person): string[] {
  return [...new Set([...ownLiveScopes(person), ...person.teams.flatMap(spaceScopes)])];
}

/** The Archives of these spaces as `personId` reads them: each space's, and beside their own My Work's what is theirs
 *  alone. Someone else's My Work gives its Archive, never what its owner alone sees. */
export const archivesOf = (personId: string, scopes: readonly string[]): string[] => [
  ...scopes.map(archiveScopeOf),
  ...(scopes.includes(personalScope(personId)) ? [privateArchiveScope(personId)] : []),
];

/** `scopes` with their Archives beside them: what Search, the Trash and the data export read. */
export const withArchives = (personId: string, scopes: readonly string[]): string[] => [
  ...scopes,
  ...archivesOf(personId, scopes),
];

// The person's own scopes, their Archive's included.
export const ownScopes = (person: Pick<Person, 'id' | 'own'>) =>
  withArchives(person.id, ownLiveScopes(person));
