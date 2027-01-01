// What Settings › AI reads and sends (liveworkspace/docs/specs/003-accounts/ai-keys.md "The account API"): the state
// of a key, never the key. A key goes out once, in a PUT's body, and nothing here keeps it.

import { MY_WORK_NAME, spacesHere } from '@liveworkspace/ui/own-space';

export type AiProviderId = 'anthropic' | 'openai';

export type AiKeyState = { provider: AiProviderId; model: string; hint: string; setAt: number };

export type AiProviderChoice = {
  id: AiProviderId;
  label: string;
  keyPrefix: string;
  defaultModel: string;
  models: { id: string; label: string }[];
};

/** A space in Settings › AI: the person's own My Work, or another they have joined, someone else's My Work included. */
export type AiSpaceKey = {
  id: string;
  name: string;
  /** Its admin: they add, replace and remove its key. */
  canManage: boolean;
  key: AiKeyState | null;
  // AI off in the space's work by its admins, or its organisation's (ai-keys.md "No AI for a team or an organisation").
  // Absent from an older server, and for a My Work that isn't an ordinary space yet: on.
  noAi?: boolean;
  organisationNoAi?: boolean;
};

/** A saved key's health (ai-keys.md "Checking a saved key"), as `POST …/ai-key/check` answers it. */
export type AiKeyHealthState =
  'working' | 'rejected' | 'no-credit' | 'model-unavailable' | 'unreachable' | 'unreadable';
export type AiKeyHealth = { state: AiKeyHealthState; checkedAt: number };

/** Where a space's saved key is checked. */
export const aiKeyCheckPath = (spaceId: string): string => `${aiKeyPath(spaceId)}/check`;

/** Where a team's AI switch is set on the account API (`PUT { off }` answers the whole state). */
export const teamAiOffPath = (teamId: string): string =>
  `/teams/${encodeURIComponent(teamId)}/ai-off`;

export type AiKeysAnswer = {
  available: boolean;
  // No AI (ai-keys.md "No AI"): every app hides its AI features for this person. Absent from an older server: on.
  off?: boolean;
  // The person's own space and its key. Its name, who manages it and its AI switch come once it is an ordinary space
  // (own-space.md); until then it is their My Work, theirs to manage, with no switch. Absent from a server older than
  // space keys, which holds none for it.
  myWork?: {
    id: string;
    shared: boolean;
    key: AiKeyState | null;
    name?: string;
    canManage?: boolean;
    noAi?: boolean;
  };
  teams: AiSpaceKey[];
  providers: AiProviderChoice[];
};

/** Where No AI is read and set on the account API (`PUT { off }` answers the whole state). */
export const AI_OFF_ROUTE = '/ai-off';

/** Where a space's key lives on the account API, a My Work's included. */
export const aiKeyPath = (spaceId: string): string =>
  `/teams/${encodeURIComponent(spaceId)}/ai-key`;

/** What the person's own space is called here. */
export const ownNameIn = (answer: AiKeysAnswer): string =>
  (answer.myWork?.name === undefined ? undefined : spacesHere().own?.name) ??
  answer.myWork?.name ??
  MY_WORK_NAME;

/** Every space the answer names, the person's own first. */
export const spacesOf = (answer: AiKeysAnswer): AiSpaceKey[] => [
  ...(answer.myWork
    ? [
        {
          id: answer.myWork.id,
          name: ownNameIn(answer),
          canManage: answer.myWork.canManage ?? true,
          key: answer.myWork.key,
          ...(answer.myWork.noAi === undefined ? {} : { noAi: answer.myWork.noAi }),
        },
      ]
    : []),
  ...answer.teams,
];

/** The person's own My Work, for a feature that makes something there and holds no account id. */
export const OWN_MY_WORK = 'own-my-work';

/** The space `spaceId` names, for someone in it; undefined for one they are not in, or none. */
export function spaceOf(answer: AiKeysAnswer, spaceId: string | null): AiSpaceKey | undefined {
  if (!spaceId) return undefined;
  const id = spaceId === OWN_MY_WORK ? answer.myWork?.id : spaceId;
  return spacesOf(answer).find((space) => space.id === id);
}

/** "Claude Fable 5.2", or the id itself for a model the list no longer has. */
export function modelLabel(providers: readonly AiProviderChoice[], key: AiKeyState): string {
  const provider = providers.find((p) => p.id === key.provider);
  return provider?.models.find((m) => m.id === key.model)?.label ?? key.model;
}

export const providerLabel = (providers: readonly AiProviderChoice[], id: AiProviderId): string =>
  providers.find((p) => p.id === id)?.label ?? id;
