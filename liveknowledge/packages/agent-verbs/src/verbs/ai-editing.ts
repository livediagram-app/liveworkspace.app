// `liveknowledge ai-editing <kb> <suggest|unverified|any> [--unverifies on|off]` (docs/specs/030-knowledgebase/
// ai-editing.md "For agents", Work Tracker 1657): the CLI's set_ai_editing, one request to the same route. Only when
// the person asks; only an Editor's full token may, and the api says why when it may not.
import { z } from 'zod';
import type { KnowledgeSettingsResponse } from '@liveknowledge/api-schema';
import { defineVerb, type Verb } from '../define';
import { jsonBody, knowledgePath } from '../knowledge';
import { AI_EDITING_VALUES } from '../knowledge/ai-editing';
import { aiEditingAnswer, aiEditingWriteOf, setAiEditingOutput } from '../mcp/ai-editing-tool';
import { aiEditingInCliWords, knowledgebaseOf } from './knowledge';

export const aiEditingSet = defineVerb({
  id: 'ai-editing',
  summary: 'Set how far agents may change the pages',
  description:
    'Sets the knowledgebase’s AI Editing, for every connected agent: suggest (Suggest Edits Only), unverified (Edit Unverified Pages) or any (Edit Any Page); --unverifies on makes an agent’s rewrite of a verified page take its verification away (in effect only under any). Run it only when the person asks. Needs an Editor’s full token; the change shows in the knowledgebase’s History.',
  behaviour: 'write',
  input: z.object({
    doc: z.string().describe('The knowledgebase: a name, id prefix or liveknowledge URL'),
    level: z.enum(AI_EDITING_VALUES).describe('suggest, unverified or any'),
    unverifies: z
      .enum(['on', 'off'])
      .optional()
      .describe('Remove Verification When AI Edits: on or off; kept as it is when left out'),
  }),
  output: z.object(setAiEditingOutput).omit({ next: true }),
  run: async (ctx, input) => {
    const id = await knowledgebaseOf(ctx, input.doc);
    const answer = await ctx.api.json<KnowledgeSettingsResponse>(
      knowledgePath(id, 'knowledge-settings'),
      jsonBody(
        'PUT',
        aiEditingWriteOf({
          aiEditing: input.level,
          aiEditUnverifies: input.unverifies === undefined ? undefined : input.unverifies === 'on',
        }),
      ),
    );
    const { next: _next, ...said } = aiEditingAnswer(id, answer);
    return aiEditingInCliWords(said);
  },
  text: (o) => [
    o.changed
      ? `~ AI Editing: ${o.was} -> ${o.ai_editing}${o.ai_edit_unverifies ? ' (unverifies a rewritten page)' : ''}`
      : `= AI Editing already ${o.ai_editing}`,
    o.ai_editing_allows,
  ],
  cli: {
    positionals: ['doc', 'level'],
    examples: [
      'liveknowledge ai-editing "Home Network" unverified',
      'liveknowledge ai-editing Handbook any --unverifies on',
    ],
    prints: 'the level it went from and to, then what an agent may change now',
  },
});

export const aiEditingVerbs: readonly Verb[] = [aiEditingSet] as Verb[];
