// Closing a liveworkspace account, asked for by an app's own server when the person deletes their
// account there, or by the person on liveworkspace.app's own Settings over their session (closeAccount, from
// account-api/signed-in.ts; Work Tracker 1758). The app sends its client credentials and the person's access token, both checked
// (app-caller.ts), and the code emailed to the person (deletion-code.ts): being signed in is not
// enough, so an account left signed in on a shared machine can't be closed by whoever sits down at it.
//
// Deleting the user takes everything else with it: sessions and linked Google accounts through
// Better Auth, and the OAuth tokens and consents through their foreign keys; teams (their inviter ids too), the
// old livediagram guests it claimed, settings and the profile are cleared first, explicitly. Every app's refresh token stops working at once; an access token
// already issued runs out on its own (minutes). Then the index is told to purge everything it holds
// for the person (index-purge.ts): recorded before the user goes, so it can't be lost, and sent again
// by the cron if the index doesn't take it now (and only once the user is gone). Its workbench goes last: pairings, sessions and the rooms they had
// open (liveworkspace/docs/specs/011-workbench/workbench.md "Ending access"). The account is closed either way.
//
// Before that, what is in their own space is made that space's in every service, when others are in it: they keep it, and
// one that can't confirm it keeps the account open (own-spaces/settle.ts).
//
// First of all, whatever of theirs runs in a space stops (teams/leaving.ts): a Google Drive sync they connected, before
// the work it copies is taken from it (liveworkspace/docs/specs/005-drive/drive.md "When it stops").
import { introspectCaller, type CallerConfig } from './app-caller.ts';
import { checkDeletionCode, underCheckLimit } from './deletion-code.ts';
import {
  closingNames,
  pendingPurgeStatement,
  purgeFromIndex,
  type IndexPurgeConfig,
} from './index-purge.ts';
import { legacyGuestCloseStatements } from './legacy-guests.ts';
import { deleteProfile } from './profiles.ts';
import { deleteSettings } from './settings.ts';
import { deleteAccountAiKey } from './ai-keys/store.ts';
import { OWN_SPACE_UNAVAILABLE } from './own-spaces/settle.ts';
import { isOwnSpaceUnsettled, leaveAllTeams } from './teams.ts';
import { NOTHING_TO_STOP, spacesOf, type StopBefore } from './teams/leaving.ts';

export const DELETE_ACCOUNT_PATH = '/delete-account';

export type DeleteAccountConfig = CloseAccountConfig & CallerConfig;

export interface CloseAccountConfig {
  auth: CallerConfig['auth'];
  index?: IndexPurgeConfig;
  // The teams that closed with it: the index hands everyone else's work in them back (deleted-team-work.ts), after the
  // purge took the account's own. Never fails the close.
  returnTeamsWork?: (teamIds: string[]) => void;
  // The account's workbench: its store dropped and its rooms closed (workbench/revoke.ts). Never fails the close.
  closeWorkbench?: (userId: string) => Promise<void>;
  // Whatever of theirs runs in a space, stopped before anything ends (teams/leaving.ts). One that can't be confirmed
  // stopped keeps the account open, its code unspent, to be tried again.
  stopBefore?: StopBefore;
  // The account's subscription, and those of the teams that closed with it: cancelled by the subscription service
  // (billing-poke.ts). Never fails the close.
  endBilling?: (userId: string, closedTeams: string[]) => void;
  // The account's Download Your Data zip, deleted by the export service (data-export/routes.ts). Never fails the close.
  removeExport?: (userId: string) => void;
  // Tries at the code, per account (deletion-code.ts).
  checkLimiter?: RateLimit;
}

export async function deleteAccount(
  request: Request,
  db: D1Database,
  config: DeleteAccountConfig,
): Promise<Response> {
  const caller = await introspectCaller(request, config);
  if (!caller.ok) return caller.response;
  return closeAccount(db, caller.userId, caller.body.code, config);
}

/** Closes `userId`'s account with the code emailed to it: the apps' door above, and liveworkspace.app's own
 *  (account-api/signed-in.ts), whose caller is the person's session. The same limit, check and steps for both. */
export async function closeAccount(
  db: D1Database,
  userId: string,
  code: unknown,
  config: CloseAccountConfig,
): Promise<Response> {
  if (!(await underCheckLimit(config.checkLimiter, userId))) {
    return Response.json({ error: 'rate_limited' }, { status: 429 });
  }
  const check = (spend: boolean) => checkDeletionCode(db, userId, String(code ?? ''), { spend });
  const right = await check(false);
  if (right !== 'ok') return Response.json({ error: right }, { status: 403 });
  // The code is right, and kept until what must stop first has.
  const stop = async () =>
    (config.stopBefore ?? NOTHING_TO_STOP)({
      userId,
      spaces: await spacesOf(db, userId),
      reason: 'closed',
      actorId: userId,
    });
  let stopped = await stop();
  if (!stopped.ok) return Response.json({ error: stopped.error }, { status: stopped.status });
  const spent = await check(true);
  if (spent !== 'ok') return Response.json({ error: spent }, { status: 403 });

  // The names the index takes off what keeps no id (a meeting's list, a mention), read while the account and its
  // profile are still here.
  const names = await closingNames(db, userId);
  // Teams first, so the apps hear that the account left each one and a team it ran passes on. The purge request is
  // recorded in the same batch, naming the teams that closed: should a later step fail, the retry finds them gone and
  // the request still names them (the cron sends it only once the user is deleted). The old livediagram guests it
  // claimed lose its id in the same batch (legacy_guest has no foreign key to the user).
  const leave = () =>
    leaveAllTeams(db, userId, Date.now(), (closed) => [
      pendingPurgeStatement(db, userId, closed),
      ...legacyGuestCloseStatements(db, userId),
    ]);
  let closedTeams: string[];
  try {
    closedTeams = await leave();
  } catch (error) {
    if (!isOwnSpaceUnsettled(error)) throw error;
    // Someone came into its own space meanwhile: what is in it is theirs too now, so it is made the space's first.
    stopped = await stop();
    if (!stopped.ok) return Response.json({ error: stopped.error }, { status: stopped.status });
    try {
      closedTeams = await leave();
    } catch (again) {
      if (!isOwnSpaceUnsettled(again)) throw again;
      return Response.json({ error: OWN_SPACE_UNAVAILABLE }, { status: 503 });
    }
  }
  // Settings and the profile have no foreign key to the account (a guest's rows have no account), so
  // they go here.
  await deleteSettings(db, userId);
  await deleteProfile(db, userId);
  // Their My Work's AI key (ai-keys.md "Deletion and export"); one they added to another space went as they left it.
  await deleteAccountAiKey(db, userId);
  const ctx = await config.auth.$context;
  await ctx.internalAdapter.deleteUser(userId);
  // One saved from another tab while the steps above ran: none can be from here on (ai-keys/store.ts mayHoldKey).
  await deleteAccountAiKey(db, userId).catch((error: unknown) =>
    console.warn('[ai-keys] second delete failed', String(error)),
  );
  // Once the user is deleted, and not before: the service asks whether they are gone before it cancels.
  config.endBilling?.(userId, closedTeams);
  // A failure is logged and left for the cron; it never keeps the account open.
  await purgeFromIndex(db, config.index ?? {}, userId, Date.now(), names);
  if (closedTeams.length > 0) config.returnTeamsWork?.(closedTeams);
  await config.closeWorkbench?.(userId);
  await stopped.value();
  config.removeExport?.(userId);
  return Response.json({ deleted: true });
}
