// The knowledgebase's AI settings in its room (docs/specs/030-knowledgebase/search-and-ask.md "Ask", "Providers"):
// the team's own key for one provider, sealed under the Worker's `AI_KEY_SECRET` and bound to this knowledgebase's
// id, with its hint, its provider and the chosen model. The key leaves this module in plain form only towards
// `callModel`; no log line, error or response holds it.
import {
  KeySealError,
  SETTING_AI_KEY,
  SETTING_AI_KEY_HINT,
  SETTING_AI_MODEL,
  SETTING_AI_PROVIDER,
  keyHint,
  openApiKey,
  putAiKey,
  putSetting,
  readSetting,
  removeAiKey,
  removeAiModel,
  sealApiKey,
} from '@liveknowledge/knowledge';
import {
  AI_OFF_WORDS,
  MODEL_PROVIDERS,
  isModelProviderId,
  isProviderModel,
  modelProvider,
  providerModel,
  type KeyAnswer,
  type KeyProviderId,
} from '@liveworkspace/ai';
import { itemSpaceId } from '@liveworkspace/api-schema/my-work';
import { ownSpaceIdOf } from '@liveworkspace/api-schema/own-space';
import { aiKeyFor, aiOffFor, type AiKeyAnswer } from '@liveworkspace/auth-client/ai-key';
import type { KnowledgeAiSettings } from '@liveknowledge/api-schema';
import { accountCredentials } from '../auth/accounts';
import type { RouteContext } from '../routes/context';
import type { DocumentEnv } from '../types';
import { rowsOf, runAll } from './knowledge-db';
import { builtInAi } from './setup-built-in-ai';

const settingOf = async (env: DocumentEnv, name: string): Promise<string | null> =>
  (await rowsOf<{ value: string }>(env, readSetting(name)))[0]?.value ?? null;

/** The provider the knowledgebase's key is for. No row (a key kept before there was a choice) is Anthropic. */
const storedProvider = async (env: DocumentEnv): Promise<KeyProviderId> =>
  modelProvider(await settingOf(env, SETTING_AI_PROVIDER)).id;

/** What AI Settings and the Ask tab read. `withHint`: an Editor's read; anyone else learns only that a key is set. */
export async function readAiSettings(
  env: DocumentEnv,
  withHint: boolean,
): Promise<KnowledgeAiSettings> {
  const [envelope, hint, model, provider] = await Promise.all([
    settingOf(env, SETTING_AI_KEY),
    settingOf(env, SETTING_AI_KEY_HINT),
    settingOf(env, SETTING_AI_MODEL),
    storedProvider(env),
  ]);
  return {
    provider,
    hasKey: envelope !== null,
    keyHint: withHint && envelope !== null ? (hint ?? '') : '',
    model: providerModel(provider, model).id,
    models: modelProvider(provider).models.map(({ id, name }) => ({ id, label: name })),
    providers: MODEL_PROVIDERS.map(({ id, name, keyPrefix }) => ({ id, label: name, keyPrefix })),
    builtIn: builtInAi(env) !== null,
  };
}

type KeyOutcome = 'stored' | 'unavailable' | 'invalid' | 'invalid-provider';

/** Seal and store the key with its provider. No provider sent: the one already stored. Another provider than the
 *  stored one replaces the key and forgets the model, in the same transaction. `unavailable`: this deployment has
 *  no `AI_KEY_SECRET`, so it keeps no key. */
export async function storeAiKey(
  env: DocumentEnv,
  documentId: string,
  provider: unknown,
  apiKey: unknown,
): Promise<KeyOutcome> {
  if (!env.AI_KEY_SECRET) return 'unavailable';
  if (provider !== undefined && !isModelProviderId(provider)) return 'invalid-provider';
  if (typeof apiKey !== 'string') return 'invalid';
  const key = apiKey.trim();
  const before = await storedProvider(env);
  const chosen = provider ?? before;
  try {
    await runAll(env, [
      ...putAiKey(await sealApiKey(env.AI_KEY_SECRET, key, documentId), keyHint(key), chosen),
      ...(chosen === before ? [] : [removeAiModel()]),
    ]);
    return 'stored';
  } catch (error) {
    if (error instanceof KeySealError) return 'invalid';
    throw error;
  }
}

export const removeStoredAiKey = (env: DocumentEnv): Promise<void> => runAll(env, [removeAiKey()]);

/** Store the model; false for an id that is not one of the stored provider's. */
export async function storeAiModel(env: DocumentEnv, model: unknown): Promise<boolean> {
  if (!isProviderModel(await storedProvider(env), model)) return false;
  await runAll(env, [putSetting(SETTING_AI_MODEL, model as string)]);
  return true;
}

type OpenedAi = { provider: KeyProviderId; apiKey: string; model: string };

/** The key in plain form with its provider and model, for a call; `no-secret`, `no-key` or `unreadable` when no
 *  model can be called. */
export async function openAi(
  env: DocumentEnv,
  documentId: string,
): Promise<OpenedAi | 'no-secret' | 'no-key' | 'unreadable'> {
  if (!env.AI_KEY_SECRET) return 'no-secret';
  const envelope = await settingOf(env, SETTING_AI_KEY);
  if (envelope === null) return 'no-key';
  try {
    const apiKey = await openApiKey(env.AI_KEY_SECRET, envelope, documentId);
    const provider = await storedProvider(env);
    const model = providerModel(provider, await settingOf(env, SETTING_AI_MODEL)).id;
    return { provider, apiKey, model };
  } catch {
    // Whatever the reason, only that it did not open: never the envelope or the secret.
    return 'unreadable';
  }
}

/** Whose request may reach a shared key (search-and-ask.md "Which key answers"): a signed-in person's own, with their
 *  access token, in the space the knowledgebase is in. An API token, a workbench session, a guest and a link visitor have no
 *  asker: they get the knowledgebase's key or built-in AI. */
type AiAsker = {
  accessToken: string;
  spaceId: string | null;
  /** That space is the asker's own, and they run it: its key is theirs to manage. */
  own?: boolean;
};

/** What says which space the knowledgebase is in: its own stored owner and team. */
type Placed = { ownerId?: string | null; teamId?: string | null };

// Theirs alone until they are converted (no claim says so); from then on a space whose admins can change their role.
const runsOwnSpace = (person: string, teams: RouteContext['teams'], spaceId: string | null) =>
  spaceId === ownSpaceIdOf(person, teams) && teams?.find((t) => t.own)?.role !== 'member';

export function askerOf(
  ctx: Pick<RouteContext, 'accountUserId' | 'token' | 'workbench' | 'bearer' | 'teams'>,
  item: Placed,
): AiAsker | null {
  if (!ctx.accountUserId || ctx.token || ctx.workbench || !ctx.bearer) return null;
  const spaceId = itemSpaceId(item);
  return {
    accessToken: ctx.bearer,
    spaceId,
    ...(runsOwnSpace(ctx.accountUserId, ctx.teams, spaceId) ? { own: true } : {}),
  };
}

/** The shared key's door (tests hand in a stand-in). */
type SharedKeyDoor = typeof aiKeyFor;
/** No AI's door for an account served without its own access token (tests hand in a stand-in). */
type AiOffDoor = typeof aiOffFor;

// `team`: the key of the space the knowledgebase is in, a My Work's included.
type AiSource = 'knowledgebase' | 'team';
type AppliedAi = OpenedAi & { source: AiSource };
type AiUnavailable =
  | 'no-secret'
  | 'no-key'
  | 'unreadable'
  | 'team-unreadable'
  | 'shared-unavailable'
  // The person has No AI on (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI"): nothing runs, on any key.
  | 'ai-off';

async function sharedKey(
  env: DocumentEnv,
  asker: AiAsker | null,
  want: 'key' | 'which',
  door: SharedKeyDoor,
): Promise<AiKeyAnswer> {
  const credentials = asker ? accountCredentials(env) : null;
  // No asker, or a server with no accounts to ask (self-hosted): no shared key can apply.
  if (!asker || !credentials) return { status: 'none' };
  return door(credentials, { accessToken: asker.accessToken, spaceId: asker.spaceId, want });
}

/** The key that answers, in order (search-and-ask.md "Which key answers"): the knowledgebase's own, else the
 *  key of the space it is in for someone in that space, else none (built-in AI). One call to accounts, and only when the knowledgebase has no key of
 *  its own. A key that is set but does not open is refused, never passed over for the next. The plain key is for the
 *  caller's one model call. */
export async function applyingAi(
  env: DocumentEnv,
  documentId: string,
  asker: AiAsker | null,
  door: SharedKeyDoor = aiKeyFor,
): Promise<AppliedAi | AiUnavailable> {
  const own = await openAi(env, documentId);
  if (typeof own !== 'string') {
    // No AI holds on the knowledgebase's own key too: the asker's choice is read (which key aside, never the key).
    if (asker && (await sharedKey(env, asker, 'which', door)).status === 'off') return 'ai-off';
    return { ...own, source: 'knowledgebase' };
  }
  if (own === 'unreadable') return own;
  const shared = await sharedKey(env, asker, 'key', door);
  if (shared.status === 'off') return 'ai-off';
  if (shared.status === 'unreadable') return 'team-unreadable';
  // Accounts could not say (down, slow, rate limited): the space may have a key, so
  // the person's words never go to built-in AI on a guess.
  if (shared.status === 'unavailable') return 'shared-unavailable';
  if (shared.status !== 'key' || !shared.key) return own;
  return {
    provider: shared.provider,
    apiKey: shared.key,
    model: providerModel(shared.provider, shared.model).id,
    source: 'team',
  };
}

/** The answers refused in words rather than passed to built-in AI: a key that is kept but does not open, accounts
 *  that could not say whose key applies, and No AI (which each route answers first, as 403 `ai_off`). */
type AiRefusal = Exclude<AiUnavailable, 'no-secret' | 'no-key'>;
export const isAiRefusal = (ai: AppliedAi | AiUnavailable | 'chosen'): ai is AiRefusal =>
  ai === 'unreadable' || ai === 'team-unreadable' || ai === 'shared-unavailable' || ai === 'ai-off';

/** The account an AI request is for when it comes without the person's own access token: an API token's (its MCP,
 *  its CLI), a workbench session's, or a person's account named with no bearer. Null for a guest or a link visitor. */
function accountWithoutBearer(
  ctx: Pick<
    RouteContext,
    'accountUserId' | 'verifiedUserId' | 'token' | 'workbench' | 'resolveOwner'
  >,
): string | null {
  const id = ctx.token
    ? ctx.verifiedUserId
    : ctx.workbench
      ? ctx.resolveOwner()
      : (ctx.accountUserId ?? null);
  return id && id.startsWith('user_') ? id : null;
}

/** Which AI a person's request runs on, No AI first (liveworkspace/docs/specs/003-accounts/ai-keys.md "No AI"):
 *  `chosen` when they picked built-in AI (Answer With), else the key order (`applyingAi`). A person with No AI on is
 *  `ai-off` whichever would answer, the knowledgebase's own key and built-in AI included: a person in person is read
 *  from the key door, anyone else with an account (an API token, a workbench session) by their account's id, and
 *  accounts that could not say for them is `shared-unavailable`, refused in words rather than run on a guess. */
export async function personAi(
  env: DocumentEnv,
  ctx: Pick<
    RouteContext,
    'accountUserId' | 'verifiedUserId' | 'token' | 'workbench' | 'bearer' | 'resolveOwner'
  >,
  documentId: string,
  item: Placed,
  chosen: boolean,
  door: SharedKeyDoor = aiKeyFor,
  offDoor: AiOffDoor = aiOffFor,
): Promise<AppliedAi | AiUnavailable | 'chosen'> {
  const asker = askerOf(ctx, item);
  if (asker) {
    if (!chosen) return applyingAi(env, documentId, asker, door);
    return (await sharedKey(env, asker, 'which', door)).status === 'off' ? 'ai-off' : 'chosen';
  }
  const account = accountWithoutBearer(ctx);
  const credentials = account ? accountCredentials(env) : null;
  if (account && credentials) {
    const off = await offDoor(credentials, account, undefined, itemSpaceId(item));
    if (off === 'off') return 'ai-off';
    if (off === 'unavailable') return 'shared-unavailable';
  }
  return chosen ? 'chosen' : applyingAi(env, documentId, null, door);
}

/** Which key would answer the asker, and its model, without opening any: what `GET ai` says ("Uses This Space's Key"). */
export async function whichAi(
  env: DocumentEnv,
  settings: KnowledgeAiSettings,
  asker: AiAsker | null,
  door: SharedKeyDoor = aiKeyFor,
): Promise<
  Pick<KnowledgeAiSettings, 'uses' | 'usesModel' | 'usesModelLabel' | 'usesProvider' | 'usesOwn'>
> {
  if (settings.hasKey) {
    const model = providerModel(settings.provider, settings.model);
    return {
      uses: 'knowledgebase',
      usesModel: model.id,
      usesModelLabel: model.name,
      usesProvider: settings.provider,
    };
  }
  const shared = await sharedKey(env, asker, 'which', door);
  const own = asker?.own ? { usesOwn: true } : {};
  if (shared.status === 'key') {
    const model = providerModel(shared.provider, shared.model);
    return {
      uses: 'team',
      ...own,
      usesModel: model.id,
      usesModelLabel: model.name,
      usesProvider: shared.provider,
    };
  }
  if (shared.status === 'unreadable') return { uses: 'team', ...own };
  return { uses: 'built-in' };
}

/** The words for a knowledgebase no model can be called in: no key and no built-in AI (`no-secret`, `no-key`), or a
 *  stored key that does not open (never swapped for built-in AI). */
export const ASK_UNAVAILABLE_WORDS = {
  'no-secret': "Built-in AI isn't set up on this server, and it keeps no key.",
  'no-key': "Built-in AI isn't set up on this server. An Editor can add an AI key in AI Settings.",
  unreadable: "This knowledgebase's AI key could not be read. Replace it in AI Settings.",
  'team-unreadable':
    "This space's AI key could not be read. One of its admins can replace it in Settings, under AI.",
  'shared-unavailable':
    "This space's AI settings couldn't be reached just now. Try again in a moment.",
  'ai-off': AI_OFF_WORDS,
} as const;

/** The key that answers, as the shared engine reads one (Describe a Rule; ai-keys.md "Every AI feature honours the
 *  choice"): the knowledgebase's own key is the item's, a key that does not open is refused, and accounts that could
 *  not say are unavailable. No key and no secret: none, so built-in AI. */
export function keyAnswerOf(ai: AppliedAi | AiUnavailable | 'chosen'): KeyAnswer {
  if (typeof ai !== 'string') {
    const source = ai.source === 'knowledgebase' ? 'item' : 'team';
    return { status: 'key', source, provider: ai.provider, model: ai.model, key: ai.apiKey };
  }
  switch (ai) {
    case 'unreadable':
      return { status: 'unreadable', source: 'item' };
    case 'team-unreadable':
      return { status: 'unreadable', source: 'team' };
    case 'shared-unavailable':
      return { status: 'unavailable' };
    case 'ai-off':
      return { status: 'off' };
    default:
      return { status: 'none' };
  }
}
