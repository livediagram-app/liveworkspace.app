// What Settings › AI reads and sends (liveworkspace/docs/specs/003-accounts/ai-keys.md "The account API"): the state
// of a key, never the key. A key goes out once, in a PUT's body, and nothing here keeps it.

export type AiProviderId = 'anthropic' | 'openai';

export type AiKeyState = { provider: AiProviderId; model: string; hint: string; setAt: number };

export type AiProviderChoice = {
  id: AiProviderId;
  label: string;
  keyPrefix: string;
  defaultModel: string;
  models: { id: string; label: string }[];
};

export type AiTeamKey = {
  id: string;
  name: string;
  canManage: boolean;
  key: AiKeyState | null;
  // AI off in the team's work by its admins, or its organisation's (ai-keys.md "No AI for a team or an organisation").
  // Absent from an older server: on.
  noAi?: boolean;
  organisationNoAi?: boolean;
  // The person's own choice in the team's work (ai-keys.md "Your choice in a team's work"). Absent from an older
  // server: their own key.
  use?: AiTeamUse;
};

/** A member's choice in a team's work: their own key, or built-in AI. */
export type AiTeamUse = 'own' | 'built-in';

/** Where a member's choice in a team's work is set (`PUT { use }` answers the whole state). */
export const teamAiUsePath = (teamId: string): string =>
  `/teams/${encodeURIComponent(teamId)}/ai-use`;

/** A saved key's health (ai-keys.md "Checking a saved key"), as `POST …/ai-key/check` answers it. */
export type AiKeyHealthState =
  'working' | 'rejected' | 'no-credit' | 'model-unavailable' | 'unreachable' | 'unreadable';
export type AiKeyHealth = { state: AiKeyHealthState; checkedAt: number };

/** Where one owner's saved key is checked. */
export const aiKeyCheckPath = (teamId: string | null): string => `${aiKeyPath(teamId)}/check`;

/** Where a team's AI switch is set on the account API (`PUT { off }` answers the whole state). */
export const teamAiOffPath = (teamId: string): string =>
  `/teams/${encodeURIComponent(teamId)}/ai-off`;

export type AiKeysAnswer = {
  available: boolean;
  // No AI (ai-keys.md "No AI"): every app hides its AI features for this person. Absent from an older server: on.
  off?: boolean;
  key: AiKeyState | null;
  teams: AiTeamKey[];
  providers: AiProviderChoice[];
};

/** Where No AI is read and set on the account API (`PUT { off }` answers the whole state). */
export const AI_OFF_ROUTE = '/ai-off';

/** Where one owner's key lives on the account API. */
export const aiKeyPath = (teamId: string | null): string =>
  teamId === null ? '/ai-key' : `/teams/${encodeURIComponent(teamId)}/ai-key`;

/** "Claude Fable 5.2", or the id itself for a model the list no longer has. */
export function modelLabel(providers: readonly AiProviderChoice[], key: AiKeyState): string {
  const provider = providers.find((p) => p.id === key.provider);
  return provider?.models.find((m) => m.id === key.model)?.label ?? key.model;
}

export const providerLabel = (providers: readonly AiProviderChoice[], id: AiProviderId): string =>
  providers.find((p) => p.id === id)?.label ?? id;
