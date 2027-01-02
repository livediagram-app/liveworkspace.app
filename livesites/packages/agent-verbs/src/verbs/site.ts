// The site verbs that read (docs/specs/015-api/cli.md "Commands").

import { z } from 'zod';
import { defineVerb, VerbRefusal } from '../define';
import { ARCHIVED_READ_MAX } from '@liveworkspace/agent-verbs/verbs/archive';
import { listAllSites, searchSites, sharedSites, type FoundSite } from '../find-sites';
import { shortestUniquePrefixes } from '@liveworkspace/agent-verbs/refs';
import {
  libraryColumn,
  sharedFlag,
  sharedRowOf,
  sharedRowShape,
} from '@liveworkspace/agent-verbs/listing';
import { readTrash, namesMatching } from '@liveworkspace/agent-verbs/trash';
import { columns, day, siteItemOf, LIST_DEFAULT_LIMIT, LIST_MAX_LIMIT, moreLine } from './shared';

const listedSite = z.object({
  ref: z.string(),
  id: z.string(),
  name: z.string(),
  library: z.string(),
  updated: z.string(),
  // In the Trash: how long until it is purged.
  purges: z.string().optional(),
  ...sharedRowShape,
});
type ListedSite = z.infer<typeof listedSite>;

// The rows `site ls` prints: each site's ref, name, library and last saved day.
function siteRows(found: readonly FoundSite[], refs: ReadonlyMap<string, string>): ListedSite[] {
  return found.map((d) => ({
    ref: refs.get(d.id)!,
    id: d.id,
    name: d.name,
    library: d.library,
    updated: day(d.updatedAt),
    ...sharedRowOf(d),
  }));
}

// A site list as compact lines: an empty list says so, a cut one says how many more.
function siteListText({
  sites: siteItems,
  more,
  query,
}: {
  sites: readonly ListedSite[];
  more: number;
  query?: string;
}): string[] {
  return [
    ...(siteItems.length === 0 ? [query ? `no sites match "${query}"` : 'no sites'] : []),
    ...columns(
      siteItems.map((d) => [
        d.ref,
        JSON.stringify(d.name),
        libraryColumn(d),
        d.purges ? `deleted ${d.updated} · purged in ${d.purges}` : d.updated,
      ]),
    ),
    ...(more > 0 ? [moreLine(siteItems.length, more, LIST_MAX_LIMIT, 'narrow with a query')] : []),
  ];
}

export const siteLs = defineVerb({
  id: 'site.ls',
  summary: 'Sites in your own space and joined teams, newest first',
  description:
    "Lists the sites the token can reach: your own space and every joined team, newest saved first. A query keeps the sites whose name, or whose folder's name, holds each of its words.",
  behaviour: 'read',
  input: z.object({
    query: z
      .string()
      .optional()
      .describe("Keep sites whose name or folder's name holds these words"),
    limit: z.coerce
      .number()
      .int()
      .min(1)
      .max(LIST_MAX_LIMIT)
      .default(LIST_DEFAULT_LIMIT)
      .describe('At most this many'),
    archived: z
      .boolean()
      .optional()
      .describe('List what is archived instead, in every space you are in'),
    shared: sharedFlag,
    team: z
      .string()
      .optional()
      .describe('What is archived in this space alone: a team’s id or name, or personal'),
    trash: z
      .boolean()
      .optional()
      .describe(
        'List the Trash instead: newest deleted first, each until it is purged (livesites site restore brings one back)',
      ),
  }),
  output: z.object({
    sites: z.array(listedSite),
    more: z.number(),
    query: z.string().optional(),
  }),
  listKey: 'sites',
  run: async (ctx, { query, limit, archived: everywhere, team, trash, shared }) => {
    if (shared) {
      if (everywhere || team !== undefined || trash)
        throw new VerbRefusal({
          status: 400,
          code: 'usage',
          message: '--shared goes with none of --archived, --team and --trash',
          hint: 'livesites site ls --shared',
        });
      const found = await sharedSites(ctx.api, query);
      return {
        sites: siteRows(found.slice(0, limit), shortestUniquePrefixes(found.map((d) => d.id))),
        more: Math.max(0, found.length - limit),
        ...(query ? { query } : {}),
      };
    }
    const archived = everywhere || team !== undefined;
    if (trash) {
      const trashed = await readTrash(ctx.api, ctx.now());
      // Refs stay unique among everything in the Trash.
      const trashRefs = shortestUniquePrefixes(trashed.map((d) => d.id));
      const kept = namesMatching(trashed, query);
      return {
        sites: kept.slice(0, limit).map((d) => ({
          ref: trashRefs.get(d.id)!,
          id: d.id,
          name: d.name,
          library: d.library,
          updated: day(d.trashedAt),
          purges: d.purgesIn,
        })),
        more: Math.max(0, kept.length - limit),
        ...(query ? { query } : {}),
      };
    }
    // A query matches a site's name or its folder's, each word, as find_sites does: the index searches. Archived
    // files are in no live library: the index lists them, one page. Refs stay unique among every site listed.
    const q = query?.trim() || undefined;
    const [all, kept] = await Promise.all([
      archived ? [] : listAllSites(ctx.api),
      archived || q
        ? searchSites(ctx.api, q, archived ? ARCHIVED_READ_MAX : LIST_MAX_LIMIT, {
            ...(archived ? { archived: true, archivedIn: team } : {}),
          })
        : null,
    ]);
    const found = kept ?? all;
    const refs = shortestUniquePrefixes([...new Set([...all, ...found].map((d) => d.id))]);
    return {
      sites: siteRows(found.slice(0, limit), refs),
      more: Math.max(0, found.length - limit),
      ...(query ? { query } : {}),
    };
  },
  text: siteListText,
  quiet: ({ sites: siteItems }) => siteItems.map((d) => d.ref),
  cli: {
    positionals: ['query'],
    examples: ['livesites site ls', 'livesites site ls auth --limit 5 --trash'],
    prints: 'one site a line: ref, name, library, last saved',
  },
});

export const siteItemView = defineVerb({
  id: 'site.view',
  summary: 'The overview: one line per tab',
  description: 'Prints the overview view of a site: one line per tab with its counts and revision.',
  behaviour: 'read',
  input: z.object({ site: z.string().describe('A name, id prefix or livesites URL') }),
  output: z.object({ text: z.string() }),
  run: async (ctx, { site }) => {
    const siteItem = await siteItemOf(ctx, site);
    const { body } = await ctx.api.text(`/sites/${encodeURIComponent(siteItem.id)}?view=overview`);
    return { text: body };
  },
  text: ({ text }) => [text],
  cli: {
    positionals: ['site'],
    examples: ['livesites site view "Coffee shop"', 'livesites site view 3f9c'],
    prints: 'the overview view',
  },
});
