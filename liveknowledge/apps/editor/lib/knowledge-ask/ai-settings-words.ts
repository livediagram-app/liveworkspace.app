// What AI Settings says (docs/specs/030-knowledgebase/search-and-ask.md "Ask", "Providers"): the key's state, and
// a refused write in words. Nothing here is handed the key, so no message can hold it.
import type {
  KnowledgeAiProvider,
  KnowledgeAiSettings,
  KnowledgeAiUses,
} from '@liveknowledge/api-schema';
import { ApiError } from '@liveworkspace/workbench/lib/api/api-error';
import { TIER_LIMITS } from '@liveworkspace/subscription';
import { providerWords } from './provider-words';

/** "No Key Yet", "Key Ending 4f2a", or "Key Added" for someone the route does not tell the ending. */
export function keyStateText(settings: Pick<KnowledgeAiSettings, 'hasKey' | 'keyHint'>): string {
  if (!settings.hasKey) return 'No Key Yet';
  return settings.keyHint ? `Key Ending ${settings.keyHint}` : 'Key Added';
}

export const KEY_ENCRYPTED_NOTE =
  'The key is encrypted when it is saved and is never shown again, here or anywhere else.';
/** Who pays on the knowledgebase's own key: the account it is on, its provider, for what it uses. */
export const teamPaysNote = (provider: KnowledgeAiProvider): string =>
  `On this knowledgebase's own key, whoever's account it is on pays ${providerWords(provider).company} for what it uses.`;
/** The same where no provider is chosen yet, or it does not matter which. */
export const TEAM_PAYS_ANY_NOTE =
  "On this knowledgebase's own key, whoever's account it is on pays its provider for what it uses.";
/** What built-in AI is, in AI Settings with subscriptions off (search-and-ask.md "Built-in AI"): the daily caps are the
 *  only limit there. With Pro on, BUILT_IN_CREDITS_NOTE is what shows. */
export const BUILT_IN_NOTE =
  'Questions, conflict checks, drafted pages and Describe to Set Up run on built-in AI, included with liveknowledge, with a daily limit for each person and each knowledgebase, as a server without subscriptions sets it.';
/** The same with Pro on (tiers.md "Built-in AI on AI credits"): built-in AI spends the owner's monthly credits. */
export const BUILT_IN_CREDITS_NOTE = `Questions, conflict checks, drafted pages, Describe to Set Up, Describe Structure and Send to Diagram run on built-in AI, each spending AI credits from the owner's month: ${TIER_LIMITS.free.aiCreditsPerMonth} on Free, ${TIER_LIMITS.pro.aiCreditsPerMonth} a member on Pro (a question 1, Describe to Set Up 2). Your own key never spends a credit.`;

type UsesSettings = Pick<KnowledgeAiSettings, 'hasKey' | 'builtIn' | 'uses'>;

/** Which key answers the person (search-and-ask.md "Which key answers"): `GET ai`'s `uses`, or, read before it (the
 *  overview), the knowledgebase's own key or built-in AI. Null when nothing can answer. */
export function aiInUse(settings: UsesSettings): KnowledgeAiUses | null {
  if (settings.hasKey) return 'knowledgebase';
  if (settings.uses === 'team') return settings.uses;
  return settings.builtIn ? 'built-in' : null;
}

const IN_USE_WORDS: Record<KnowledgeAiUses, string> = {
  knowledgebase: "This Knowledgebase's Key",
  team: "This Space's Key",
  'built-in': 'Built-In AI',
};

/** AI Settings' line: "Uses This Space's Key". Null when nothing can answer. */
export function aiInUseTitle(settings: UsesSettings | null): string | null {
  const uses = settings ? aiInUse(settings) : null;
  return uses ? `Uses ${IN_USE_WORDS[uses]}` : null;
}

/** Whether any AI answers here: a key (the knowledgebase's, or its space's), or built-in AI. */
export const hasAnyAi = (settings: UsesSettings): boolean => aiInUse(settings) !== null;

export type AiSettingsAction = 'save-key' | 'remove-key' | 'set-model';

const FALLBACK: Record<AiSettingsAction, string> = {
  'save-key': 'The key could not be saved. Check your connection and try again.',
  'remove-key': 'The key could not be removed. Check your connection and try again.',
  'set-model': 'The model could not be changed. Check your connection and try again.',
};

/** A refused or failed write, by its code and status alone. `provider`: the one the key was typed for. */
export function aiSettingsFailureText(
  err: unknown,
  action: AiSettingsAction,
  provider: KnowledgeAiProvider,
): string {
  if (err instanceof ApiError) {
    const words = providerWords(provider);
    if (err.code === 'invalid_key')
      return `That is not ${/^[aeiou]/i.test(words.spoken) ? 'an' : 'a'} ${words.spoken} API key. Copy it again from ${words.console} and paste it whole.`;
    if (err.code === 'invalid_model') return 'Choose one of the listed models.';
    if (err.code === 'invalid_provider') return 'Choose Anthropic or OpenAI.';
    if (err.code === 'ask_unavailable') return 'This server is not set up to keep a key.';
    if (err.status === 403) return 'Only an Editor can change the AI settings.';
    if (err.status === 429) return 'Too many changes at once. Wait a moment and try again.';
  }
  return FALLBACK[action];
}
