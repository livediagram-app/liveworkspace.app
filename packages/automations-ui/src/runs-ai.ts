// Whether a rule's steps run AI (an AI step, or an AI action like ai_triage), anywhere in them, an If / Else's lists
// included. With No AI on (ai-keys.md "No AI") the templates gallery leaves out every template this is true of.

const isAiKind = (kind: unknown) =>
  kind === 'ai' || (typeof kind === 'string' && kind.startsWith('ai_'));

function holdsAi(part: unknown): boolean {
  if (Array.isArray(part)) return part.some(holdsAi);
  if (!part || typeof part !== 'object') return false;
  const record = part as Record<string, unknown>;
  return isAiKind(record['kind']) || Object.values(record).some(holdsAi);
}

/** True when a rule body's steps hold an AI step, at any depth. */
export const runsAi = (body: { steps?: unknown } | null | undefined): boolean =>
  holdsAi(body?.steps);
