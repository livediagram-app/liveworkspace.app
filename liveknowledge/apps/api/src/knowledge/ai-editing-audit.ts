// A change of a knowledgebase's AI Editing as History keeps it (docs/specs/030-knowledgebase/ai-editing.md "Who sets
// it", Work Tracker 1657): a `setting_changed` key written into the room's outbox once the setting is, by the person
// or by their agent for them, with the level it went to and the one it left in words. And the settings a create
// carries, the level its maker chose among them.
import {
  aiEditingWords,
  isAiEditing,
  isReviewEvery,
  parseKnowledgeSettings,
  type KnowledgeSettings,
} from '@liveknowledge/document';
import type { SettingChangeRecord } from '@liveworkspace/index-app';
import type { ItemAgent } from '@liveworkspace/index-client';

/** The setting's name in History: "AI Editing Changed". */
export const AI_EDITING_SETTING = 'AI Editing';

/** The record of a change from `was` to `now`, or null when nothing in effect changed or no one is named to have done
 *  it (a link's visitor with no identity). */
export function aiEditingChange(
  actorId: string | null,
  agent: ItemAgent | null,
  was: Pick<KnowledgeSettings, 'aiEditing' | 'aiEditUnverifies'>,
  now: Pick<KnowledgeSettings, 'aiEditing' | 'aiEditUnverifies'>,
  at: number,
  key: string = crypto.randomUUID(),
): SettingChangeRecord | null {
  const from = aiEditingWords(was);
  const to = aiEditingWords(now);
  if (from === to || !actorId) return null;
  return { key, actorId, agent, setting: { name: AI_EDITING_SETTING, to, from }, at };
}

/** The settings a create carries (verification.md "The Review Period", ai-editing.md "Who sets it", page-surface.md
 *  "Page labels"): as stored, when they name a period, a level the api knows or labels; AI Editing only from a person or a token that is not read-only, never
 *  from a workbench session. Null when nothing is carried, and the knowledgebase reads as the default. */
export function carriedKnowledgeSettings(
  sent: unknown,
  caller: { token?: { readOnly?: boolean } | null; workbench?: unknown },
): KnowledgeSettings | null {
  const named = sent && typeof sent === 'object' ? (sent as Record<string, unknown>) : null;
  // The labels too (knowledgebase-for-agents.md "Labels for agents"): an agent's create_document makes its pages'
  // labels with them, in the one request.
  if (
    !named ||
    (!isReviewEvery(named.reviewEvery) &&
      !isAiEditing(named.aiEditing) &&
      !Array.isArray(named.labels))
  )
    return null;
  const settings = parseKnowledgeSettings(named);
  if (!caller.workbench && !caller.token?.readOnly) return settings;
  const { aiEditing: _ai, aiEditUnverifies: _un, ...rest } = settings;
  return rest;
}
