// set_ai_editing (docs/specs/030-knowledgebase/ai-editing.md "Who sets it" and "For agents", Work Tracker 1657): an
// Editor's agent changes the knowledgebase's AI Editing when its person asks, as the person could in the dialog. The
// api decides who may (an Editor's full token) and records each change in History; the tool says so before it is
// called, so a model reaches for it only on its person's word. `create_document` takes the same two fields.
import { z } from 'zod';
import { mcpTool } from '@liveworkspace/agent-verbs/mcp/tool';
import type {
  AgentScope,
  KnowledgeAiEditing,
  KnowledgeSettingsResponse,
} from '@liveknowledge/api-schema';
import { AI_EDITING_VALUES, aiEditingFieldsOf } from '../knowledge/ai-editing';

const level = z
  .enum(AI_EDITING_VALUES)
  .describe(
    '"suggest" (Suggest Edits Only: every agent change is a suggestion for a person to accept), "unverified" ' +
      '(Edit Unverified Pages: agents rewrite pages nobody has verified) or "any" (Edit Any Page: agents rewrite ' +
      'every page, verified ones too).',
  );

const unverifies = z
  .boolean()
  .describe(
    'Remove Verification When AI Edits: under "any", a verified page an agent rewrites goes back to not verified, ' +
      'for a person to check. Kept as it is when left out; in effect only under "any".',
  );

export const setAiEditingShape = {
  documentId: z.string().describe('The knowledgebase (from find_documents).'),
  aiEditing: level,
  aiEditUnverifies: unverifies.optional(),
};

export const setAiEditingOutput = {
  documentId: z.string().describe('The knowledgebase id.'),
  ai_editing: z.enum(AI_EDITING_VALUES).describe('The level now.'),
  ai_edit_unverifies: z
    .boolean()
    .describe('True where the level is "any" and a rewrite takes a page’s verification away.'),
  was: z.enum(AI_EDITING_VALUES).describe('The level before this call.'),
  changed: z.boolean().describe('False when it was already so: nothing was written.'),
  ai_editing_allows: z
    .string()
    .describe('What this connection may change here now, as get_context would say it.'),
  next: z.string().describe('What to tell the person.'),
};

/** The two AI Editing fields create_document takes, the same as set_ai_editing's. */
export const createAiEditingShape = {
  aiEditing: level
    .optional()
    .describe(
      'The knowledgebase’s AI Editing from the start: how far agents may change its pages. Only when the person ' +
        'asked for it; left out, Suggest Edits Only. ' +
        level.description,
    ),
  aiEditUnverifies: unverifies.optional(),
};

export const mcpSetAiEditing = mcpTool('set_ai_editing', {
  behaviour: 'write',
  idempotent: true,
  title: 'Set the knowledgebase’s AI Editing',
  description:
    'Change how far agents may change this knowledgebase’s pages themselves (its AI Editing, what get_context ' +
    'answers as ai_editing): "suggest", "unverified" or "any", and aiEditUnverifies under "any". Only when the ' +
    'person asks for it in this conversation (for example "turn AI editing on" or "let Claude write the pages"), ' +
    'never on your own to get past a refusal: when write_page is refused, suggest the change with suggest_edit, ' +
    'or ask the person whether they want AI Editing changed. It applies to every agent connected to the ' +
    'knowledgebase, not only you. Only for an Editor’s connection with the write scope; the change is shown in ' +
    'the knowledgebase’s History as yours, for your person. Tell the person what it is now.',
  inputSchema: setAiEditingShape,
  outputSchema: setAiEditingOutput,
});

/** The settings write the two fields ask for: the knowledge-settings PUT's body. */
export const aiEditingWriteOf = (args: {
  aiEditing: KnowledgeAiEditing;
  aiEditUnverifies?: boolean | undefined;
}): { aiEditing: KnowledgeAiEditing; aiEditUnverifies?: boolean } => ({
  aiEditing: args.aiEditing,
  ...(args.aiEditUnverifies === undefined ? {} : { aiEditUnverifies: args.aiEditUnverifies }),
});

// A connection that set it holds every scope: only an Editor's full token may (ai-editing.md "Who sets it").
const SETTER_SCOPES: readonly AgentScope[] = ['read', 'suggest', 'write'];

const LEVEL_WORDS: Record<KnowledgeAiEditing, string> = {
  suggest: 'Suggest Edits Only',
  unverified: 'Edit Unverified Pages',
  any: 'Edit Any Page',
};

/** set_ai_editing's answer from the PUT's: the level now and before, and what this connection may do now. */
export function aiEditingAnswer(documentId: string, answer: KnowledgeSettingsResponse) {
  const now = aiEditingFieldsOf(
    answer.knowledgeSettings.aiEditing,
    answer.knowledgeSettings.aiEditUnverifies,
    SETTER_SCOPES,
  );
  const was = answer.was?.aiEditing ?? 'suggest';
  const changed =
    was !== now.ai_editing ||
    (answer.was?.aiEditUnverifies === true) !==
      (answer.knowledgeSettings.aiEditUnverifies === true);
  return {
    documentId,
    ...now,
    was,
    changed,
    next: changed
      ? `AI Editing is now ${LEVEL_WORDS[now.ai_editing]}${now.ai_edit_unverifies ? ', and a rewrite of a verified page takes its verification away' : ''}, for every connected agent; it shows in the knowledgebase’s History. Tell the person.`
      : `AI Editing was already ${LEVEL_WORDS[now.ai_editing]}: nothing changed.`,
  };
}
