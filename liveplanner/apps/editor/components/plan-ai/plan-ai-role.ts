// The person's role on the plan as the editor knows it (the api's grant has the last word). A module of its own, with
// no imports but a type, so Edit with AI's row in Tools (plan-ai-tools-item.tsx), which every plan loads, names the
// role without pulling the host's sheet store and its schemas into the editor's first load.
import type { PlanAiRole } from '@liveplanner/items';

/** An Editor, a Participant (cards and cells), else a Viewer. */
export function planAiRoleOf(isReadOnly: boolean, canEditCards: boolean): PlanAiRole {
  if (!isReadOnly) return 'edit';
  return canEditCards ? 'participate' : 'view';
}
