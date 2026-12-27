// `tab style` (docs/specs/015-api/cli.md "Commands"; docs/specs/024-agents/agent-changesets.md "Style"): one tab's
// theme, finish or font changed, or every tab's, as the MCP's style_project does, one style changeset a tab.
import { z } from 'zod';
import {
  CLIENT_HEADER,
  type ChangesetRequest,
  type ChangesetResponse,
} from '@liveplanner/api-schema';
import { FINISHES, type Finish } from '@liveplanner/project';
import { resolveTab } from '../addressing';
import { defineVerb, VerbRefusal } from '../define';
import { styleLineFor, styleOf } from '../tab-style';
import { projectOf, tabPath } from './shared';

export const tabStyle = defineVerb({
  id: 'tab.style',
  summary: "Change a tab's theme, finish or font",
  description:
    'Restyles one tab (--tab), or every tab of the plan, whatever its kind: a theme (template view lists them), a ' +
    'finish or a font. Colours still on the old theme follow it; ones set by hand stay.',
  behaviour: 'write',
  input: z.object({
    project: z.string().describe('A name, id prefix or liveplanner URL'),
    tab: z.string().optional().describe('A tab name or id prefix; every tab when omitted'),
    theme: z.string().optional().describe('A theme id'),
    finish: z
      .enum(FINISHES as unknown as [Finish, ...Finish[]])
      .optional()
      .describe('flexible, professional, sketch or marker'),
    font: z.string().optional().describe('A font id'),
  }),
  output: z.object({
    tabs: z.array(z.object({ tabId: z.string(), name: z.string(), rev: z.number().nullable() })),
    lines: z.array(z.string()),
  }),
  run: async (ctx, input) => {
    const style = styleOf(input);
    if (typeof style === 'string')
      throw new VerbRefusal({
        status: 400,
        code: 'usage',
        message: style.replace(
          'Give a "theme", a "finish" or a "font".',
          'give --theme, --finish or --font',
        ),
        hint: 'for example: liveplanner tab style <project> --theme forest --finish sketch',
      });
    const project = await projectOf(ctx, input.project);
    // A tab outside a tab-scoped grant answers 404, and a connected one stands for another file, so every tab means
    // every tab of the plan's own the caller reaches.
    const tabs = input.tab
      ? [resolveTab(project.tabs, input.tab, input.project, ctx.log)]
      : [...project.tabs]
          .filter((t) => !(t as { outOfScope?: boolean }).outOfScope && !t.connection)
          .sort((a, b) => a.orderIndex - b.orderIndex);
    if (tabs.length === 0)
      throw new VerbRefusal({
        status: 404,
        code: 'not_found',
        message: 'This plan has no tab you can reach.',
        hint: `liveplanner tab ls ${JSON.stringify(input.project)}`,
      });
    const done: { tabId: string; name: string; rev: number | null }[] = [];
    const lines: string[] = [];
    for (const tab of tabs) {
      const body: ChangesetRequest = { style };
      try {
        const answer = await ctx.api.json<ChangesetResponse>(
          `${tabPath(project.id, tab.id)}/changesets`,
          {
            method: 'POST',
            headers: { [CLIENT_HEADER]: 'cli' },
            body: JSON.stringify(body),
          },
        );
        done.push({ tabId: tab.id, name: tab.name, rev: answer.changeset?.rev ?? null });
        lines.push(styleLineFor(tab.name, style, answer.changeset !== null));
      } catch (err) {
        // A refusal stops the run; the tabs before it stay restyled, and say so.
        for (const line of lines) ctx.notice(line);
        throw err;
      }
    }
    return { tabs: done, lines };
  },
  text: ({ lines }) => lines,
  quiet: ({ tabs }) => tabs.map((t) => t.tabId),
  cli: {
    positionals: ['project'],
    examples: [
      'liveplanner tab style "Sprint 14" --theme forest --finish sketch',
      'liveplanner tab style 3f9c --tab Board --font caveat',
    ],
    prints: 'Restyled tab "<name>": <what changed>., one tab a line',
  },
});
