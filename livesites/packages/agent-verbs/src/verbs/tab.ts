// The tab verbs that read (docs/specs/015-api/cli.md "Commands"): the tabs of a site, and a view of one.

import { z } from 'zod';
import { TAB_VIEW_NAMES, type TabResponse } from '@livesites/api-schema';
import { defineVerb } from '../define';
import { READ_SITE_DEFAULT_BUDGET } from '../mcp/schema';
import { shortestUniquePrefixes } from '@liveworkspace/agent-verbs/refs';
import { siteOutline } from './site-model';
import { columns, siteItemOf, tabOf, tabPath } from './shared';

const tabFlag = z
  .string()
  .optional()
  .describe('A tab name or id prefix; the first tab when omitted');

// A site's tabs as `tab ls` lists them: in order, numbered from 1, each with the shortest unique ref. The CLI
// lists a pull file's tabs with it too.
export function tabListOf(
  tabs: readonly { id: string; name: string; orderIndex: number; folder?: string }[],
) {
  const ordered = [...tabs].sort((a, b) => a.orderIndex - b.orderIndex);
  const refs = shortestUniquePrefixes(ordered.map((t) => t.id));
  return ordered.map((t, i) => {
    // Its tab folder, when it has one (docs/specs/006-site/tab-folders.md "Agents").
    const folder = t.folder?.trim();
    return {
      index: i + 1,
      ref: refs.get(t.id)!,
      id: t.id,
      name: t.name,
      ...(folder ? { folder } : {}),
    };
  });
}

export const tabLs = defineVerb({
  id: 'tab.ls',
  summary: "The site's tabs",
  description:
    'Lists the tabs of a site in order: position, ref, name and the tab folder it is in.',
  behaviour: 'read',
  input: z.object({ site: z.string().describe('A name, id prefix or livesites URL') }),
  output: z.object({
    tabs: z.array(
      z.object({
        index: z.number(),
        ref: z.string(),
        id: z.string(),
        name: z.string(),
        folder: z.string().optional(),
      }),
    ),
  }),
  listKey: 'tabs',
  run: async (ctx, { site }) => {
    const siteItem = await siteItemOf(ctx, site);
    return { tabs: tabListOf(siteItem.tabs) };
  },
  text: ({ tabs }) =>
    tabs.length
      ? columns(
          tabs.map((t) => [
            String(t.index),
            t.ref,
            JSON.stringify(t.name),
            ...(t.folder ? [`in ${JSON.stringify(t.folder)}`] : []),
          ]),
        )
      : ['no tabs'],
  quiet: ({ tabs }) => tabs.map((t) => t.ref),
  cli: {
    positionals: ['site'],
    examples: ['livesites tab ls "Coffee shop"', 'livesites tab ls 3f9c -q'],
    prints: 'one tab a line: position, ref, name, then in "<folder>" for a tab in a tab folder',
  },
});

const TAB_VIEWS = ['site', ...TAB_VIEW_NAMES] as const;

export const tabView = defineVerb({
  id: 'tab.view',
  summary: 'A view of a tab; its site by default',
  description:
    'Prints a view of a tab: site (default, what site outline prints; --ref for one page or section) or comments (its open comment threads; --all adds resolved ones). --budget fits it to that many tokens; --raw prints the plain tab as stored instead.',
  behaviour: 'read',
  input: z.object({
    site: z.string().describe('A name, id prefix or livesites URL'),
    tab: tabFlag,
    view: z
      .enum(TAB_VIEWS)
      .default('site')
      .describe(`One of ${TAB_VIEWS.join(', ')}`),
    ref: z
      .string()
      .optional()
      .describe('site: a page (id, route, place, title), a section id, header or footer'),
    budget: z.coerce
      .number()
      .int()
      .min(1)
      .optional()
      .describe('Fit the view to about this many tokens'),
    all: z.boolean().optional().describe('comments: include resolved threads'),
    json: z.boolean().optional().describe('The view as JSON'),
    raw: z.boolean().optional().describe('The plain tab as stored, as JSON, instead of a view'),
  }),
  output: z.object({ text: z.string().optional(), json: z.unknown().optional() }),
  run: async (ctx, input) => {
    if (input.view === 'site' && !input.raw) {
      const { site, tab, ref } = input;
      return siteOutline.run!(ctx, {
        site,
        budget: input.budget ?? READ_SITE_DEFAULT_BUDGET,
        ...(tab === undefined ? {} : { tab }),
        ...(ref === undefined ? {} : { ref }),
      });
    }
    const { site: siteItem, tab } = await tabOf(ctx, input.site, input.tab);
    const path = tabPath(siteItem.id, tab.id);
    if (input.raw) return { json: (await ctx.api.json<TabResponse>(path)).tab };
    const query = new URLSearchParams({
      view: input.view,
      ...(input.budget === undefined ? {} : { budget: String(input.budget) }),
      ...(input.all ? { all: '1' } : {}),
      ...(input.json ? { json: '1' } : {}),
    });
    const { body } = await ctx.api.text(`${path}?${query}`);
    return input.json ? { json: JSON.parse(body) as unknown } : { text: body };
  },
  text: ({ text, json }) => [text ?? JSON.stringify(json)],
  json: (output) => output.json ?? { text: output.text },
  cli: {
    positionals: ['site'],
    examples: ['livesites tab view "Coffee shop"', 'livesites tab view 3f9c --view comments --all'],
    prints: 'the view',
  },
});
