// Which AI a feature runs on, as its source line says it (liveworkspace/docs/specs/003-accounts/ai-keys.md "The source
// line (AiSource)"): worked out in the page from the same `GET /api/account/ai-key` Settings › AI reads, by the same
// order the servers follow (the key of the space the item is in, for someone in it, else built-in AI). Pure,
// apart from the change event's two lines. Nothing here ever holds a key: the answer has none.
import { aiKeyFailureWords, type AiKeyFailure } from '@liveworkspace/ai/key-failure';
import {
  modelLabel,
  spaceOf,
  type AiKeysAnswer,
  type AiProviderId,
} from '../account-panels/ai/ai-keys';
import { AI_KEY_CHANGED_EVENT } from './ai-key-changed';

/** Whose key a line names. */
export type AiSourceOwner = 'space' | 'item';

export type AiSourceLine =
  // Not read yet: the line keeps its height, with no words.
  | { kind: 'loading' }
  // Built-in AI. `canChange`: whoever can add a key to the space the item is in, its admins.
  | { kind: 'built-in'; canChange: boolean }
  // A key: whose, its provider and model by name, and whether this person may change it.
  | {
      kind: 'key';
      owner: AiSourceOwner;
      provider: AiProviderId;
      model: string;
      canChange: boolean;
    }
  // A key that failed on the last call, in the failure's fixed words.
  | {
      kind: 'failed';
      owner: AiSourceOwner;
      provider: AiProviderId | null;
      words: string;
      canChange: boolean;
    };

export { AI_KEY_CHANGED_EVENT };

/** Says a space's key, or its model, changed. */
export function announceAiKeyChanged(): void {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(AI_KEY_CHANGED_EVENT));
}

/** The provider as a line names it: the company, short. */
export const PROVIDER_NAMES: Readonly<Record<AiProviderId, string>> = {
  anthropic: 'Anthropic',
  openai: 'OpenAI',
};

const OWNER_OF: Readonly<Record<AiKeyFailure['source'], AiSourceOwner>> = {
  item: 'item',
  team: 'space',
};

/** The line for the space `spaceId` names (null: no item yet, or one in no space, so built-in AI), from Settings' answer. A
 *  key that failed on the last call (`failure`) wins until the next answer, so the line says so and offers to fix it. */
export function aiSourceOf(
  answer: AiKeysAnswer,
  spaceId: string | null,
  failure: AiKeyFailure | null = null,
): AiSourceLine {
  const space = spaceOf(answer, spaceId);
  if (failure) {
    const owner = OWNER_OF[failure.source];
    return {
      kind: 'failed',
      owner,
      provider: failure.provider,
      words: aiKeyFailureWords(failure),
      // A space's key is its admins' to fix; the item's own is the app's (it passes its own action).
      canChange: owner === 'space' && space?.canManage === true,
    };
  }
  if (space?.key && answer.available)
    return {
      kind: 'key',
      owner: 'space',
      provider: space.key.provider,
      model: modelLabel(answer.providers, space.key),
      canChange: space.canManage,
    };
  // A deployment that keeps no keys has none to add, and only a space's admins may: the line says built-in AI alone.
  return { kind: 'built-in', canChange: answer.available && space?.canManage === true };
}
