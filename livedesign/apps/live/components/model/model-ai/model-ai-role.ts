// The person's role on the model as the editor knows it (the api's grant has the last word). A module of its own, with
// no imports but a type, so Edit with AI's row in Tools (model-ai-tools-item.tsx) and its view share it without the
// row pulling the view's code into the editor's first load.
import type { ModelAiRole } from '@livedesign/api-schema';

/** An Editor changes the model; a Participant and a Viewer ask only (model-ai.md "Share roles"). */
export function modelAiRoleOf(level: string | null | undefined): ModelAiRole {
  return level === 'edit' ? 'edit' : level === 'participate' ? 'participate' : 'view';
}
