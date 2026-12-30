// The account API's AI key routes (liveworkspace/docs/specs/003-accounts/ai-keys.md "The account API"), on both doors:
// the session on liveworkspace.app and an account's bearer through an app's router. Both doors have already refused a
// guest, an API token and a cross-origin write before these run. A key comes in once, in a PUT's body, and never goes
// out: every answer is the state (`AiKeyState`), the hint only to whoever may change the key.
import {
  MODEL_PROVIDERS,
  checkProviderKey,
  isModelProviderId,
  isProviderModel,
  modelProvider,
  providerFetch,
  type KeyProviderId,
  type ModelFailureKind,
} from '@liveworkspace/ai';
import { accountName } from '../account-api/shared.ts';
import { error, json, readBody, type WaitUntil } from '../account-api/http.ts';
import type { Env } from '../env.ts';
import { rangeOf } from '../rate-limit.ts';
import { getTeamAuthority } from '../teams.ts';
import { readAiOff, writeAiOff } from './ai-off.ts';
import { readMemberTeamAiOff, readTeamsAiOff, setTeamAiOff } from './no-ai-scopes.ts';
import { sendAiKeyChanged, teamAiKeyEvent, type AiKeyChange } from './notify.ts';
import {
  aiKeyHint,
  aiKeySecrets,
  AiKeySealError,
  isAiKeyShaped,
  openAiKey,
  sealAiKey,
  type AiKeyOwner,
} from './seal.ts';
import {
  aiKeySaved,
  isAiTeamUse,
  setAiTeamUseStatement,
  deleteAiKeyStatement,
  readAiKey,
  readTeamAiKeys,
  saveAiKeyStatement,
  setAiModelStatement,
  stateOf,
  type AiKeyOwnerKind,
  type AiKeyRow,
} from './store.ts';

type AiKeyDeps = {
  // The provider check's way out: the global fetch, through providerFetch (tests hand in a fake).
  fetch?: typeof fetch;
  now?: () => number;
};

/** The providers and their models, as Settings lists them: the one list, @liveworkspace/ai's. */
const AI_PROVIDERS = MODEL_PROVIDERS.map((p) => ({
  id: p.id,
  label: p.name,
  keyPrefix: p.keyPrefix,
  defaultModel: p.defaultModel,
  models: p.models.map((m) => ({ id: m.id, label: m.name })),
}));

// A provider's answer to the key check, as the routes refuse it.
const CHECK_REFUSAL: Partial<Record<ModelFailureKind, [number, string]>> = {
  'bad-key': [422, 'key_rejected'],
  'no-credit': [422, 'key_no_credit'],
  'model-unavailable': [422, 'key_model_unavailable'],
};

// The most a change's body may be: a key is at most 512 characters, so a few KB is plenty, and a bigger body is
// refused before it is read.
const MAX_AI_KEY_BODY_BYTES = 4096;

// A saved key's health, as Settings › AI says it (ai-keys.md "Checking a saved key"): the provider's answer to the
// same cheap call saving makes, or that the key no longer opens.
type KeyHealth =
  'working' | 'rejected' | 'no-credit' | 'model-unavailable' | 'unreachable' | 'unreadable';
const HEALTH_OF: Partial<Record<ModelFailureKind, KeyHealth>> = {
  'bad-key': 'rejected',
  'no-credit': 'no-credit',
  'model-unavailable': 'model-unavailable',
};

const TEAM_ROUTES = new Set(['ai-key', 'ai-off', 'ai-use']);

/** Whether `parts` is an AI route (`['ai-key']`, `['ai-off']`, `['ai-key', 'check']`, `['teams', id, 'ai-key']`,
 *  `['teams', id, 'ai-off']`, `['teams', id, 'ai-use']`, `['teams', id, 'ai-key', 'check']`). */
export const isAiKeyPath = (parts: string[]): boolean =>
  (parts.length === 1 && (parts[0] === 'ai-key' || parts[0] === 'ai-off')) ||
  (parts.length === 2 && parts[0] === 'ai-key' && parts[1] === 'check') ||
  (parts.length === 3 && parts[0] === 'teams' && TEAM_ROUTES.has(parts[2]!)) ||
  (parts.length === 4 && parts[0] === 'teams' && parts[2] === 'ai-key' && parts[3] === 'check');

type Owner = { kind: AiKeyOwnerKind; id: string; teamName?: string };

async function readState(env: Env, userId: string) {
  const db = env.AUTH_DB;
  const [own, teams, off, teamsOff] = await Promise.all([
    readAiKey(db, 'account', userId),
    readTeamAiKeys(db, userId),
    readAiOff(db, userId),
    readTeamsAiOff(db, userId),
  ]);
  return {
    available: aiKeySecrets(env) !== null,
    // No AI: every app hides its AI features for this person, and every AI call for them is refused.
    off,
    key: own ? stateOf(own) : null,
    teams: teams.map((team) => {
      const canManage = team.role === 'admin';
      const state = team.key ? stateOf(team.key) : null;
      // A member uses the team's key and is told it is there; only its admins see its ending.
      return {
        id: team.id,
        name: team.name,
        canManage,
        key: state && !canManage ? { ...state, hint: '' } : state,
        // No AI for the team's work: its own switch, and its organisation's over it (ai-keys.md "No AI for a team or
        // an organisation").
        noAi: teamsOff.get(team.id)?.team ?? false,
        organisationNoAi: teamsOff.get(team.id)?.organisation ?? false,
        // The person's own choice in the team's work (ai-keys.md "Your choice in a team's work"); theirs alone.
        use: team.use,
      };
    }),
    providers: AI_PROVIDERS,
  };
}

/** The AI key routes: `['ai-key']` and `['teams', id, 'ai-key']`. Null for any other path. */
export async function aiKeyRoutes(
  request: Request,
  env: Env,
  actor: { id: string; email?: string | null; name?: string | null },
  parts: string[],
  waitUntil: WaitUntil,
  deps: AiKeyDeps = {},
): Promise<Response | null> {
  if (!isAiKeyPath(parts)) return null;
  // No AI (ai-keys.md "No AI"): read by every app's page as it loads, so its own small answer; set by Settings › AI
  // and the welcome's Your AI step, answering the whole state. No key is needed, so no secret and no write limit.
  if (parts[0] === 'ai-off') {
    if (request.method === 'GET') {
      // With `?team=`, the team's work: off by the person's own choice, or the team's or its organisation's.
      const team = new URL(request.url).searchParams.get('team');
      const own = await readAiOff(env.AUTH_DB, actor.id);
      if (own || !team) return json({ off: own, by: own ? 'account' : null });
      const by = await readMemberTeamAiOff(env.AUTH_DB, actor.id, team.slice(0, 100));
      return json({ off: by !== null, by });
    }
    if (request.method !== 'PUT') return error(405, 'method_not_allowed');
    const { off } = await readBody(request);
    if (typeof off !== 'boolean') return error(400, 'invalid_off');
    if (!(await writeAiOff(env.AUTH_DB, actor.id, off, (deps.now ?? Date.now)()))) {
      return error(404, 'unknown_owner');
    }
    console.info('[ai-keys] no-ai', { off });
    return json(await readState(env, actor.id));
  }
  // A team's switch (ai-keys.md "No AI for a team or an organisation"): its admins only, answering the whole state.
  if (parts[2] === 'ai-off') {
    if (request.method !== 'PUT') return error(405, 'method_not_allowed');
    const done = await setTeamAiOff(
      env.AUTH_DB,
      { id: actor.id, email: actor.email ?? null, name: actor.name ?? null },
      parts[1]!,
      (await readBody(request)).off,
      (deps.now ?? Date.now)(),
    );
    if (!done.ok) return error(done.status, done.error);
    return json(await readState(env, actor.id));
  }
  // The person's own choice in a team's work (ai-keys.md "Your choice in a team's work"): any joined member, for
  // themselves. No key is involved, so no secret and no write limit.
  if (parts[2] === 'ai-use') {
    if (request.method !== 'PUT') return error(405, 'method_not_allowed');
    const { use } = await readBody(request);
    if (!isAiTeamUse(use)) return error(400, 'invalid_use');
    const done = await setAiTeamUseStatement(
      env.AUTH_DB,
      actor.id,
      parts[1]!,
      use,
      (deps.now ?? Date.now)(),
    ).run();
    if (!done.meta.changes) return error(404, 'not_found');
    console.info('[ai-keys] team-use', { use });
    return json(await readState(env, actor.id));
  }
  if (parts.at(-1) === 'check') return checkSavedKey(request, env, actor.id, parts, deps);
  const personal = parts.length === 1;
  const team = !personal;
  const { method } = request;
  const db = env.AUTH_DB;
  if (personal && method === 'GET') return json(await readState(env, actor.id));
  if (method !== 'PUT' && method !== 'PATCH' && method !== 'DELETE')
    return error(405, 'method_not_allowed');

  let owner: Owner = { kind: 'account', id: actor.id };
  if (team) {
    const me = await getTeamAuthority(db, parts[1]!, actor.id);
    if (!me) return error(404, 'not_found');
    if (me.role !== 'admin') return error(403, 'admin_only');
    owner = { kind: 'team', id: parts[1]!, teamName: me.teamName };
  }
  const secrets = aiKeySecrets(env);
  if (!secrets) return error(503, 'ai_keys_unavailable');
  // Per account, and per network across accounts, so saving is no way to test a list of stolen keys.
  if (env.AI_KEY_WRITE_LIMITER) {
    for (const key of [`write:${actor.id}`, `write-range:${rangeOf(request, env)}`]) {
      if (!(await env.AI_KEY_WRITE_LIMITER.limit({ key })).success)
        return error(429, 'rate_limited');
    }
  }
  const now = (deps.now ?? Date.now)();
  const stored = await readAiKey(db, owner.kind, owner.id);

  // Who changed it and how, for the audit log and the email; read only for a change that tells.
  const told = async (change: AiKeyChange, provider: KeyProviderId, saved?: AiKeyRow) => {
    const name = await accountName(db, actor.id);
    return {
      event:
        owner.kind === 'team'
          ? [
              teamAiKeyEvent(
                db,
                {
                  teamId: owner.id,
                  teamName: owner.teamName!,
                  actor: { id: actor.id, name },
                  change,
                  provider,
                  at: now,
                },
                saved && aiKeySaved(saved),
              ),
            ]
          : [],
      email: () => {
        if (change === 'model') return;
        waitUntil(
          sendAiKeyChanged(env, owner, {
            change,
            provider,
            actorName: name,
            at: now,
            ...(owner.teamName ? { teamName: owner.teamName } : {}),
          }),
        );
      },
    };
  };

  if (method === 'DELETE') {
    if (!stored) return error(404, 'no_key');
    const tell = await told('removed', stored.provider);
    await db.batch([deleteAiKeyStatement(db, owner.kind, owner.id), ...tell.event]);
    console.info('[ai-keys] removed', { kind: owner.kind, provider: stored.provider });
    tell.email();
    return json(await readState(env, actor.id));
  }

  // The body is read here and nowhere logged: a PUT's holds the key. A body too big for any key is not read.
  if (Number(request.headers.get('content-length') ?? 0) > MAX_AI_KEY_BODY_BYTES) {
    return error(413, 'too_large');
  }
  const body = await readBody(request);
  if (method === 'PATCH') {
    if (!stored) return error(404, 'no_key');
    if (!isProviderModel(stored.provider, body.model)) return error(400, 'invalid_model');
    const tell = await told('model', stored.provider);
    await db.batch([
      setAiModelStatement(db, owner.kind, owner.id, body.model as string),
      ...tell.event,
    ]);
    console.info('[ai-keys] model', { kind: owner.kind, provider: stored.provider });
    return json(await readState(env, actor.id));
  }

  if (!isModelProviderId(body.provider)) return error(400, 'invalid_provider');
  const provider = body.provider;
  const model = body.model === undefined ? modelProvider(provider).defaultModel : body.model;
  if (!isProviderModel(provider, model)) return error(400, 'invalid_model');
  const apiKey = typeof body.key === 'string' ? body.key.trim() : '';
  if (!isAiKeyShaped(apiKey)) return error(400, 'invalid_key');
  const check = await checkProviderKey({
    provider,
    apiKey,
    model: model as string,
    fetch: providerFetch(provider, deps.fetch),
  });
  if (!check.ok) {
    console.warn('[ai-keys] check failed', { provider, kind: check.kind });
    const [status, code] = CHECK_REFUSAL[check.kind] ?? [502, 'key_check_failed'];
    return error(status, code);
  }
  const ownerKey = `${owner.kind}:${owner.id}` as AiKeyOwner;
  const { sealed, version } = await sealAiKey(secrets, ownerKey, provider, apiKey);
  const row: AiKeyRow = {
    ownerKind: owner.kind,
    ownerId: owner.id,
    provider,
    model: model as string,
    sealed,
    keyVersion: version,
    hint: aiKeyHint(apiKey),
    setBy: actor.id,
    setAt: now,
  };
  const tell = await told(stored ? 'replaced' : 'set', provider, row);
  const [kept] = await db.batch([saveAiKeyStatement(db, row), ...tell.event]);
  if (!kept?.meta.changes) {
    // The team was deleted, or they stopped running it, while the provider was asked.
    console.info('[ai-keys] not kept: the owner is gone', { kind: owner.kind, provider });
    return team && (await getTeamAuthority(db, owner.id, actor.id))
      ? error(403, 'admin_only')
      : error(404, 'not_found');
  }
  console.info('[ai-keys] saved', { kind: owner.kind, provider });
  tell.email();
  return json(await readState(env, actor.id));
}

/** Checks a saved key with its provider now (ai-keys.md "Checking a saved key"): the same free call saving makes, the
 *  key opened for it and dropped after, nothing written. A team's only for its admins. */
async function checkSavedKey(
  request: Request,
  env: Env,
  actorId: string,
  parts: string[],
  deps: AiKeyDeps,
): Promise<Response> {
  if (request.method !== 'POST') return error(405, 'method_not_allowed');
  const db = env.AUTH_DB;
  let owner: { kind: AiKeyOwnerKind; id: string } = { kind: 'account', id: actorId };
  if (parts[0] === 'teams') {
    const me = await getTeamAuthority(db, parts[1]!, actorId);
    if (!me) return error(404, 'not_found');
    if (me.role !== 'admin') return error(403, 'admin_only');
    owner = { kind: 'team', id: parts[1]! };
  }
  const secrets = aiKeySecrets(env);
  if (!secrets) return error(503, 'ai_keys_unavailable');
  // Each check calls the provider, so it is limited as saves are, counted apart from them.
  if (
    env.AI_KEY_WRITE_LIMITER &&
    !(await env.AI_KEY_WRITE_LIMITER.limit({ key: `check:${actorId}` })).success
  ) {
    return error(429, 'rate_limited');
  }
  const stored = await readAiKey(db, owner.kind, owner.id);
  if (!stored) return error(404, 'no_key');
  const checkedAt = (deps.now ?? Date.now)();
  let state: KeyHealth;
  try {
    const apiKey = await openAiKey(
      secrets,
      `${owner.kind}:${owner.id}` as AiKeyOwner,
      stored.provider,
      stored.sealed,
    );
    const check = await checkProviderKey({
      provider: stored.provider,
      apiKey,
      model: stored.model,
      fetch: providerFetch(stored.provider, deps.fetch),
    });
    state = check.ok ? 'working' : (HEALTH_OF[check.kind] ?? 'unreachable');
  } catch (cause) {
    if (!(cause instanceof AiKeySealError)) throw cause;
    state = 'unreadable';
  }
  console.info('[ai-keys] checked', { kind: owner.kind, provider: stored.provider, state });
  return json({ health: { state, checkedAt } });
}
