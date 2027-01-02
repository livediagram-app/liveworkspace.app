// The access rule (liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Sharing and access"): the owner, and
// every joined member of the item's team, edit everything; anyone else needs a live share link, at its
// level and on its tab, and the item's share password when it has one. Team membership comes from the
// token's `teams` claim, and from accounts for a team the claim does not hold yet (fresh-teams.ts).

import { isApp, levelAtLeast, type App, type Level } from '@liveworkspace/index-client';
import { driveReaches, type Caller, type Person } from './auth';
import { publicLinkOpens } from './community-spaces';
import type { Env } from './env';
import { inTeamNow } from './fresh-teams';
import { fail, json, notFound, unauthorized } from './http';
import { isRememberedSharePassword, verifySharePassword } from './password-hash';
import { codeRefusal, guessRefusal, wrongCodeRefusal, wrongGuessRefusal } from './share-guesses';
import {
  ruleIsOn,
  signInRefusal,
  SIGN_IN_COLUMNS,
  SIGN_IN_JOIN,
  type SignInColumns,
} from './share-sign-in';
import { spaceIdOf } from './my-work';
import {
  directAccess,
  getItemRow,
  LIVE_LINK,
  memberAccess,
  type Access,
  type ItemRow,
} from './rows';

type LinkRow = {
  code: string;
  level: Level;
  tab_id: string | null;
  hash: string | null;
  public: number;
  // The site it was made for: a site's link (sharing.ts).
  site_id: string | null;
} & Partial<SignInColumns>;

// The live link a caller holds for an item: the code they sent, or else the one they opened it through
// before (Shared with me). With the item's password hash, when it has one.
async function linkFor(env: Env, itemId: string, caller: Caller): Promise<LinkRow | null> {
  const now = Date.now();
  if (caller.share) {
    return env.INDEX_DB.prepare(
      `SELECT sl.code, sl.level, sl.tab_id, sl.public, sl.site_id, sp.hash, ${SIGN_IN_COLUMNS} FROM share_links sl
       LEFT JOIN share_passwords sp ON sp.item_id = sl.item_id
       ${SIGN_IN_JOIN('sl')}
       WHERE sl.code = ? AND sl.item_id = ? AND ${LIVE_LINK('sl')}`,
    )
      .bind(caller.share.code, itemId, now)
      .first<LinkRow>();
  }
  if (!caller.person) return null;
  return env.INDEX_DB.prepare(
    `SELECT sl.code, sl.level, sl.tab_id, sl.public, sl.site_id, sp.hash, ${SIGN_IN_COLUMNS} FROM shared_with sw
     JOIN share_links sl ON sl.code = sw.share_code AND sl.item_id = sw.item_id
     LEFT JOIN share_passwords sp ON sp.item_id = sl.item_id
     ${SIGN_IN_JOIN('sl')}
     WHERE sw.person_id = ? AND sw.item_id = ? AND ${LIVE_LINK('sl')}`,
  )
    .bind(caller.person.id, itemId, now)
    .first<LinkRow>();
}

// A link's access, after its password. A refusal is the response to send. A public link (a Community post's) never
// asks for one: behind a password it is closed, and answers as missing. A password this isolate hasn't already found
// right is a guess (share-guesses.ts): counted against the visitor's network before it is checked, and, when wrong,
// against the item. The right one opens the item even while others' wrong guesses hold the item over its limit.
// `nameLink`: the caller sent no code and reached the link through their own Shared with me row, so a password asked
// of them names the link's code (and nothing else), for their editor to ask for it ("Reopened without the code").
// The item's sign-in rule comes first (share-sign-in.ts): a guest, nobody or an account at another domain is refused
// before any password is read, so the rule spends no guesses. Behind a rule a public link is closed, as behind a password.
export async function linkAccess(
  env: Env,
  row: Pick<ItemRow, 'id' | 'team_id' | 'app'>,
  link: LinkRow,
  password: string | null,
  visitor: string | null,
  nameLink = false,
  person: Person | null = null,
): Promise<Access | Response> {
  const itemId = row.id;
  // A site's link is a viewing surface for everyone too, closed the same way behind a password or a rule.
  const open = !!link.public || link.site_id !== null;
  if ((link.hash || ruleIsOn(row.app, link)) && open) return notFound();
  // A team's, while its organisation has Community publishing off: closed as well (community-spaces.ts).
  if (link.public && !(await publicLinkOpens(env, row))) return notFound();
  const outside = signInRefusal(row.app, link, person);
  if (outside) return outside;
  if (link.hash) {
    if (!password) {
      return nameLink
        ? json({ error: 'password_required', link: link.code }, { status: 401 })
        : fail(401, 'password_required');
    }
    if (!(await isRememberedSharePassword(link.hash, password))) {
      const refused = await guessRefusal(env, itemId, visitor);
      if (refused) return refused;
      if (!(await verifySharePassword(link.hash, password))) {
        return wrongGuessRefusal(env, itemId, visitor);
      }
    }
  }
  return {
    // A public link is a viewing surface for everyone, whatever level its row holds.
    level: open ? 'view' : link.level,
    tabId: link.tab_id,
    via: 'link',
    code: link.code,
    ...(open ? { public: true as const } : {}),
    ...(link.site_id ? { site: link.site_id } : {}),
  };
}

// What the caller may do with a row. A trashed item is reached only by its owner and team.
export async function accessTo(env: Env, row: ItemRow, caller: Caller): Promise<Access | Response> {
  let own = await ownAccess(env, row, caller.person);
  // The owner's and a member's own access, unless the request comes in through a public link (a Community post's):
  // that is a viewing surface for everyone, its author and their team included, so it opens at the link's level as
  // any visitor's does (one-explorer-contracts.md "Sharing and access"). Only a request that names a code asks.
  if (own && !caller.share) return own;
  if (!caller.person && !caller.share) return unauthorized();
  // Someone with no access of their own, held for wrong codes (share-guesses.ts): refused before this one is read.
  const held = !own && caller.share ? codeRefusal(caller.share) : null;
  if (held) return held;
  const link = await linkFor(env, row.id, caller);
  // Nobody's link opens it: someone added to its owner's My Work since their token was minted is in that space now.
  // Asked only here, so a link's visitor waits on nothing.
  if (!own && !link && caller.person) own = await joinedMyWork(env, row, caller.person);
  if (own && !link?.public && !link?.site_id) return own;
  // An item the caller can't reach answers as missing, revealing nothing. The code they sent for it is a wrong one.
  if (row.trashed_at !== null || !link) {
    return (caller.share && (await wrongCodeRefusal(env, caller.share))) || notFound();
  }
  return linkAccess(
    env,
    row,
    link,
    caller.share?.password ?? null,
    caller.share?.visitor ?? null,
    // No code sent: the link is the person's own Shared with me row (linkFor), so they opened it before.
    !caller.share,
    caller.person,
  );
}

// The access of someone in the item's owner's My Work, as accounts has it now.
export async function joinedMyWork(
  env: Env,
  row: SpaceRow,
  person: Person,
): Promise<Access | null> {
  const space = row.team_id === null ? spaceIdOf(row) : null;
  return space && (await inTeamNow(env, person, space)) ? memberAccess(row, person) : null;
}

type SpaceRow = Pick<ItemRow, 'owner_id' | 'team_id' | 'archived_at'> & { scope?: string };

// The owner's or a joined member's access, or null for anyone else.
export async function ownAccess(
  env: Env,
  row: SpaceRow,
  person: Person | null,
): Promise<Access | null> {
  const direct = directAccess(row, person);
  if (direct) return direct;
  // A team made, joined or entered since their token was minted (fresh-teams.ts).
  if (row.team_id && person && (await inTeamNow(env, person, row.team_id))) {
    return { level: 'edit', tabId: null, via: 'team', code: null };
  }
  return null;
}

export type Loaded = { row: ItemRow; access: Access };

// An item and the caller's access to it, at least `need`. `manage` asks for its owner or team.
export async function loadItem(
  env: Env,
  id: string,
  caller: Caller,
  need: Level,
  options: { manage?: boolean } = {},
): Promise<Loaded | Response> {
  if (!caller.person && !caller.share) return unauthorized();
  const row = await getItemRow(env, id);
  if (!row) return notFound();
  // An app acting for a person reaches its own items only; another app's answers as missing.
  if (caller.person?.app && caller.person.app !== row.app) return notFound();
  // The Drive mirror reaches the person's personal items only; a team's, or anyone else's, answers as missing.
  if (!driveReaches(caller.person, row)) return notFound();
  // What is archived is in no mirror: it leaves the folder as a deleted file does.
  if (caller.person?.drive && row.archived_at !== null && row.trashed_at === null)
    return notFound();
  const access = await accessTo(env, row, caller);
  if (access instanceof Response) return access;
  if (options.manage && access.via === 'link') return fail(403, 'forbidden');
  if (!levelAtLeast(access.level, need)) return fail(403, 'forbidden');
  return { row, access };
}

/** An item some app makes and opens: never an uploaded file, which no app has a door for. */
export type AppItemRow = ItemRow & { app: App };
export const isAppItem = (row: ItemRow): row is AppItemRow => isApp(row.app);

/** `loadItem` for what only an app's items have (connected tabs, calls, approvals, sends, webhooks, Live Data): a file
 *  answers as missing there, whatever the caller may do with it. */
export async function loadAppItem(
  ...args: Parameters<typeof loadItem>
): Promise<{ row: AppItemRow; access: Access } | Response> {
  const loaded = await loadItem(...args);
  if (loaded instanceof Response) return loaded;
  const { row, access } = loaded;
  return isAppItem(row) ? { row, access } : notFound();
}

/** `getItemRow` for the same: a file is no item there. */
export async function getAppItemRow(env: Env, id: string): Promise<AppItemRow | null> {
  const row = await getItemRow(env, id);
  return row && isAppItem(row) ? row : null;
}
