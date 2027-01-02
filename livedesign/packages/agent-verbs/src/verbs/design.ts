// The design verbs that read (docs/specs/015-api/cli.md "Commands").

import { z } from 'zod';
import { defineVerb, VerbRefusal } from '../define';
import { ARCHIVED_READ_MAX } from '@liveworkspace/agent-verbs/verbs/archive';
import { listAllDesigns, searchDesigns, sharedDesigns, type FoundDesign } from '../find-designs';
import { shortestUniquePrefixes } from '@liveworkspace/agent-verbs/refs';
import {
  libraryColumn,
  sharedFlag,
  sharedRowOf,
  sharedRowShape,
} from '@liveworkspace/agent-verbs/listing';
import { readTrash, namesMatching } from '@liveworkspace/agent-verbs/trash';
import { columns, day, designOf, LIST_DEFAULT_LIMIT, LIST_MAX_LIMIT, moreLine } from './shared';

const listedDesign = z.object({
  ref: z.string(),
  id: z.string(),
  name: z.string(),
  library: z.string(),
  updated: z.string(),
  // In the Trash: how long until it is purged.
  purges: z.string().optional(),
  ...sharedRowShape,
});
type ListedDesign = z.infer<typeof listedDesign>;

// The rows `design ls` prints: each design's ref, name, library and last saved day.
function designRows(
  found: readonly FoundDesign[],
  refs: ReadonlyMap<string, string>,
): ListedDesign[] {
  return found.map((d) => ({
    ref: refs.get(d.id)!,
    id: d.id,
    name: d.name,
    library: d.library,
    updated: day(d.updatedAt),
    ...sharedRowOf(d),
  }));
}

// A design list as compact lines: an empty list says so, a cut one says how many more.
function designListText({
  designs,
  more,
  query,
}: {
  designs: readonly ListedDesign[];
  more: number;
  query?: string;
}): string[] {
  return [
    ...(designs.length === 0 ? [query ? `no designs match "${query}"` : 'no designs'] : []),
    ...columns(
      designs.map((d) => [
        d.ref,
        JSON.stringify(d.name),
        libraryColumn(d),
        d.purges ? `deleted ${d.updated} · purged in ${d.purges}` : d.updated,
      ]),
    ),
    ...(more > 0 ? [moreLine(designs.length, more, LIST_MAX_LIMIT, 'narrow with a query')] : []),
  ];
}

export const designLs = defineVerb({
  id: 'design.ls',
  summary: 'Designs in your own space and joined teams, newest first',
  description:
    "Lists the designs the token can reach: your own space and every joined team, newest saved first. A query keeps the designs whose name, or whose folder's name, holds each of its words.",
  behaviour: 'read',
  input: z.object({
    query: z
      .string()
      .optional()
      .describe("Keep designs whose name or folder's name holds these words"),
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
        'List the Trash instead: newest deleted first, each until it is purged (livedesign design restore brings one back)',
      ),
  }),
  output: z.object({
    designs: z.array(listedDesign),
    more: z.number(),
    query: z.string().optional(),
  }),
  listKey: 'designs',
  run: async (ctx, { query, limit, archived: everywhere, team, trash, shared }) => {
    if (shared) {
      if (everywhere || team !== undefined || trash)
        throw new VerbRefusal({
          status: 400,
          code: 'usage',
          message: '--shared goes with none of --archived, --team and --trash',
          hint: 'livedesign design ls --shared',
        });
      const found = await sharedDesigns(ctx.api, query);
      return {
        designs: designRows(found.slice(0, limit), shortestUniquePrefixes(found.map((d) => d.id))),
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
        designs: kept.slice(0, limit).map((d) => ({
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
    // A query matches a design's name or its folder's, each word, as find_designs does: the index searches. Archived
    // files are in no live library: the index lists them, one page. Refs stay unique among every design listed.
    const q = query?.trim() || undefined;
    const [all, kept] = await Promise.all([
      archived ? [] : listAllDesigns(ctx.api),
      archived || q
        ? searchDesigns(ctx.api, q, archived ? ARCHIVED_READ_MAX : LIST_MAX_LIMIT, {
            ...(archived ? { archived: true, archivedIn: team } : {}),
          })
        : null,
    ]);
    const found = kept ?? all;
    const refs = shortestUniquePrefixes([...new Set([...all, ...found].map((d) => d.id))]);
    return {
      designs: designRows(found.slice(0, limit), refs),
      more: Math.max(0, found.length - limit),
      ...(query ? { query } : {}),
    };
  },
  text: designListText,
  quiet: ({ designs }) => designs.map((d) => d.ref),
  cli: {
    positionals: ['query'],
    examples: ['livedesign design ls', 'livedesign design ls auth --limit 5 --trash'],
    prints: 'one design a line: ref, name, library, last saved',
  },
});

export const designView = defineVerb({
  id: 'design.view',
  summary: 'The overview: one line per tab',
  description:
    'Prints the overview view of a design: one line per tab with its counts and revision.',
  behaviour: 'read',
  input: z.object({ doc: z.string().describe('A name, id prefix or livedesign URL') }),
  output: z.object({ text: z.string() }),
  run: async (ctx, { doc }) => {
    const design = await designOf(ctx, doc);
    const { body } = await ctx.api.text(`/designs/${encodeURIComponent(design.id)}?view=overview`);
    return { text: body };
  },
  text: ({ text }) => [text],
  cli: {
    positionals: ['doc'],
    examples: ['livedesign design view "Auth flow"', 'livedesign design view 3f9c'],
    prints: 'the overview view',
  },
});
