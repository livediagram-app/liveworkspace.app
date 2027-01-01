// What the API asks accounts: who is signed in, what they are called, their settings and whom to notify.
import { readSpacePeople } from '@liveworkspace/index-app';
import { hasApiTokenPrefix, isApiTokenFormat } from '@livemanage/api-schema';
import { createPersonIdentity } from '@liveworkspace/api-core/person-identity';
import {
  isAccountId,
  notificationRecipients,
  readProfiles,
  readSettings,
  sendPush,
  writeSettings,
  type SettingsApp,
  type TeamPerson,
} from '@liveworkspace/auth-client';
import { accountCredentials } from '@liveworkspace/auth-client/api-tokens';
import { createPusher } from '@liveworkspace/index-app';
import {
  isAllSetting,
  joinSettings,
  splitSettings,
  type SettingsBlob,
} from '@liveworkspace/settings';
import { indexService } from './index-service';
import type { Env } from './types';

export { accountCredentials };
const APP: SettingsApp = 'livemanage.app';

export const getPersonIdentity = createPersonIdentity({
  items: 'persons',
  resolvedElsewhere: (token) => isApiTokenFormat(token),
});
export { hasApiTokenPrefix, isApiTokenFormat };

/** Runs `ask` with the app's credentials. Null where there are none, or when accounts can't answer. */
async function ask<T>(
  env: Env,
  what: string,
  run: (credentials: NonNullable<ReturnType<typeof accountCredentials>>) => Promise<T>,
): Promise<T | null> {
  const credentials = accountCredentials(env);
  if (!credentials) return null;
  try {
    return await run(credentials);
  } catch (error) {
    console.warn('[accounts] not answered', { what, error: String(error) });
    return null;
  }
}

type PublicProfile = { name: string | null; color: string | null };

export async function profileOf(env: Env, id: string): Promise<PublicProfile> {
  const found = isAccountId(id)
    ? await ask(env, 'profile', (credentials) => readProfiles(credentials, [id]))
    : null;
  return { name: found?.[0]?.name ?? null, color: found?.[0]?.color ?? null };
}

/** The names of these people, by id, for whose file is shared with the caller. One with no name, or none to be had, is
 *  left out. */
export async function namesOf(
  env: Env,
  ids: readonly string[],
): Promise<Map<string, { name: string }>> {
  const asked = ids.filter(isAccountId);
  const found = asked.length
    ? await ask(env, 'names', (credentials) => readProfiles(credentials, asked))
    : null;
  return new Map((found ?? []).flatMap(({ id, name }) => (name ? [[id, { name }] as const] : [])));
}

export const teamPeople = (env: Env, teamId: string): Promise<TeamPerson[] | null> =>
  ask(env, 'team', (credentials) => readSpacePeople(credentials, teamId));

export type NotifySetting = 'notifyActionAssigned' | 'notifyCatchupDue' | 'notifyPersonJoin';

/** Who of `ids` wants this email, with their address. */
export const recipientsOf = async (
  env: Env,
  ids: readonly string[],
  setting: NotifySetting,
): Promise<Map<string, string>> =>
  (await ask(env, 'recipients', (credentials) =>
    notificationRecipients(credentials, {
      app: APP,
      ids: ids.filter(isAccountId),
      setting,
      scope: isAllSetting(setting) ? 'all' : 'app',
    }),
  )) ?? new Map<string, string>();

/** Whether this account can open the file now. Asked of the index before anything about it is sent to them. */
export async function canOpen(env: Env, itemId: string, personId: string): Promise<boolean> {
  const caller = { kind: 'delegate', personId, teams: [] } as const;
  return (await indexService.requestGrant(env, caller, itemId, null)).ok;
}

export const pusher = createPusher<Env>({
  send: async (env, notifications) =>
    void (await ask(env, 'push', (c) => sendPush(c, notifications))),
  isAccount: isAccountId,
  teamPeople,
  indexGrants: canOpen,
});

// Throws when accounts can't be reached, which the route answers as unavailable.
export async function readPreferences(env: Env, owner: string): Promise<SettingsBlob | null> {
  const credentials = accountCredentials(env);
  if (!credentials || !isAccountId(owner)) return null;
  const { all, app } = await readSettings(credentials, { owner, app: APP });
  return joinSettings(all, app);
}
export async function writePreferences(env: Env, owner: string, patch: SettingsBlob) {
  const credentials = accountCredentials(env);
  if (!credentials || !isAccountId(owner)) return false;
  const { all, app } = splitSettings(patch);
  const named = (part: SettingsBlob) => Object.keys(part).length > 0;
  if (named(all) || named(app))
    await writeSettings(credentials, {
      owner,
      app: APP,
      patch: { ...(named(all) ? { all } : {}), ...(named(app) ? { app } : {}) },
    });
  return true;
}
