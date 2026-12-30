// The tab verbs that read (docs/specs/015-api/cli.md "Commands"): the tabs of a site, a view of one, and
// its lint, as the api serves them.

import { z } from 'zod';
import { revOfEtag, TAB_VIEW_NAMES, type LintReport } from '@livesites/api-schema';
import { formatLintReport } from '@livesites/page-lint';
import { readPlainTab, recordCopy, type ReadCopy } from '../copies';
import { defineVerb, type VerbContext } from '../define';
import { shortestUniquePrefixes } from '@liveworkspace/agent-verbs/refs';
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

// A view the api serves, as text or (with --json) its JSON.
const viewOutput = z.object({ text: z.string().optional(), json: z.unknown().optional() });

const viewQuery = (params: Record<string, string | number | boolean | undefined>) =>
  Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== false)
    .map(([key, value]) => `${key}=${encodeURIComponent(value === true ? '1' : String(value))}`)
    .join('&');

// The plain tab read beside a view becomes a read copy when both name the same revision; a read that raced a write
// is repeated once, and kept only if it then agrees (CLI24).
async function keepCopyOf(
  ctx: VerbContext,
  siteId: string,
  tabId: string,
  viewRev: number | null,
  plain: ReadCopy | null,
): Promise<void> {
  if (!ctx.copies || viewRev === null) return;
  const agreed = plain?.rev === viewRev ? plain : await readPlainTab(ctx, siteId, tabId);
  if (agreed?.rev !== viewRev) {
    ctx.log(`copy skipped ${siteId}/${tabId} view rev ${viewRev}`);
    return;
  }
  await ctx.copies.record(siteId, tabId, agreed);
  ctx.log(`copy recorded ${siteId}/${tabId} rev ${agreed.rev}`);
}

export const tabView = defineVerb({
  id: 'tab.view',
  summary: 'A view of a tab; the outline by default',
  description:
    'Prints a view of a tab as the api renders it: outline (default), graph, layout, comments, show (needs --ref), find (needs --text) or pages (the tab’s wireframe pages). --budget fits it to that many tokens; --raw prints the plain tab instead.',
  behaviour: 'read',
  input: z.object({
    site: z.string().describe('A name, id prefix or livesites URL'),
    tab: tabFlag,
    view: z
      .enum(TAB_VIEW_NAMES)
      .default('outline')
      .describe(`One of ${TAB_VIEW_NAMES.join(', ')}`),
    ref: z.string().optional().describe('show: the element by ref, or selected'),
    text: z.string().optional().describe('find: the text to look for'),
    budget: z.coerce
      .number()
      .int()
      .min(1)
      .optional()
      .describe('Fit the view to about this many tokens'),
    only: z.string().optional().describe('outline, layout: one element and what nests under it'),
    coarse: z.boolean().optional().describe('layout: rows instead of geometry'),
    style: z.boolean().optional().describe('outline: add style attributes'),
    all: z.boolean().optional().describe('comments: include resolved threads'),
    json: z.boolean().optional().describe('The view as JSON'),
    raw: z.boolean().optional().describe('The plain tab as stored, as JSON, instead of a view'),
  }),
  output: viewOutput,
  run: async (ctx, input) => {
    const { site: siteItem, tab } = await tabOf(ctx, input.site, input.tab);
    const query = viewQuery({
      view: input.view,
      ref: input.ref,
      q: input.text,
      budget: input.budget,
      only: input.only,
      coarse: input.coarse,
      style: input.style,
      all: input.all,
      json: input.json,
    });
    if (input.raw) {
      const copy = await recordCopy(ctx, siteItem.id, tab.id);
      const plain = copy ?? (await readPlainTab(ctx, siteItem.id, tab.id));
      return { json: plain?.tab ?? null };
    }
    const path = `${tabPath(siteItem.id, tab.id)}?${query}`;
    const [view, plain] = await Promise.all([
      ctx.api.text(path),
      ctx.copies ? readPlainTab(ctx, siteItem.id, tab.id) : null,
    ]);
    await keepCopyOf(ctx, siteItem.id, tab.id, revOfEtag(view.etag), plain);
    return input.json ? { json: JSON.parse(view.body) as unknown } : { text: view.body };
  },
  text: ({ text, json }) => [text ?? JSON.stringify(json)],
  json: (output) => output.json ?? { text: output.text },
  cli: {
    positionals: ['site'],
    examples: [
      'livesites tab view "Coffee shop"',
      'livesites tab view 3f9c --view show --ref orders',
    ],
    prints: 'the view as the api serves it',
  },
});

export const tabLint = defineVerb({
  id: 'tab.lint',
  summary: 'The page lint: text that does not fit where it is drawn',
  description:
    'Prints the page lint of a tab: a summary line, then one finding a line (a label or text that needs more room than its box, or text printed over other text), each ending with a fix as edit operations. Exits 1 when a finding is an error.',
  behaviour: 'read',
  input: z.object({
    site: z.string().describe('A name, id prefix or livesites URL'),
    tab: tabFlag,
  }),
  output: z.object({ findings: z.array(z.unknown()), errors: z.number(), text: z.string() }),
  listKey: 'findings',
  run: async (ctx, input) => {
    const { site: siteItem, tab } = await tabOf(ctx, input.site, input.tab);
    const report = await ctx.api.json<LintReport>(
      `${tabPath(siteItem.id, tab.id)}?view=lint&json=1`,
    );
    return {
      findings: report.findings,
      errors: report.counts.error,
      text: formatLintReport(report),
    };
  },
  text: ({ text }) => [text],
  exitCode: ({ errors }) => (errors > 0 ? 1 : 0),
  cli: {
    positionals: ['site'],
    examples: ['livesites tab lint "Coffee shop"', 'livesites tab lint 3f9c --tab Home'],
    prints: 'the lint summary line, then one finding a line',
  },
});
