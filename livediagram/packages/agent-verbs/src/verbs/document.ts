// The document verbs that read (docs/specs/015-api/cli.md "Commands").

import { z } from 'zod';
import { defineVerb, VerbRefusal } from '../define';
import { ARCHIVED_READ_MAX } from '@liveworkspace/agent-verbs/verbs/archive';
import {
  listAllDocuments,
  searchDocuments,
  sharedDocuments,
  type FoundDocument,
} from '../find-documents';
import { shortestUniquePrefixes } from '@liveworkspace/agent-verbs/refs';
import {
  libraryColumn,
  sharedFlag,
  sharedRowOf,
  sharedRowShape,
} from '@liveworkspace/agent-verbs/listing';
import { readTrash, namesMatching } from '@liveworkspace/agent-verbs/trash';
import { columns, day, documentOf, LIST_DEFAULT_LIMIT, LIST_MAX_LIMIT, moreLine } from './shared';

export const listedDocument = z.object({
  ref: z.string(),
  id: z.string(),
  name: z.string(),
  library: z.string(),
  updated: z.string(),
  // In the Trash: how long until it is purged.
  purges: z.string().optional(),
  ...sharedRowShape,
});
export type ListedDocument = z.infer<typeof listedDocument>;

// The rows `document ls` prints, shared with `link ls`: each document's ref, name, library and last saved day.
export function documentRows(
  found: readonly FoundDocument[],
  refs: ReadonlyMap<string, string>,
): ListedDocument[] {
  return found.map((d) => ({
    ref: refs.get(d.id)!,
    id: d.id,
    name: d.name,
    library: d.library,
    updated: day(d.updatedAt),
    ...sharedRowOf(d),
  }));
}

// A document list as compact lines: an empty list says so, a cut one says how many more.
export function documentListText({
  documents,
  more,
  query,
}: {
  documents: readonly ListedDocument[];
  more: number;
  query?: string;
}): string[] {
  return [
    ...(documents.length === 0 ? [query ? `no documents match "${query}"` : 'no documents'] : []),
    ...columns(
      documents.map((d) => [
        d.ref,
        JSON.stringify(d.name),
        libraryColumn(d),
        d.purges ? `deleted ${d.updated} · purged in ${d.purges}` : d.updated,
      ]),
    ),
    ...(more > 0 ? [moreLine(documents.length, more, LIST_MAX_LIMIT, 'narrow with a query')] : []),
  ];
}

export const documentLs = defineVerb({
  id: 'document.ls',
  summary: 'Documents in your own space and joined teams, newest first',
  description:
    'Lists the documents the token can reach: your own space and every joined team, newest saved first. A query keeps the documents whose name, or whose folder\u2019s name, holds each of its words.',
  behaviour: 'read',
  input: z.object({
    query: z
      .string()
      .optional()
      .describe('Keep documents whose name or folder\u2019s name holds each word of this'),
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
        'List the Trash instead: newest deleted first, each until it is purged (livediagram document restore brings one back)',
      ),
  }),
  output: z.object({
    documents: z.array(listedDocument),
    more: z.number(),
    query: z.string().optional(),
  }),
  listKey: 'documents',
  run: async (ctx, { query, limit, archived: everywhere, team, trash, shared }) => {
    if (shared) {
      if (everywhere || team !== undefined || trash)
        throw new VerbRefusal({
          status: 400,
          code: 'usage',
          message: '--shared goes with none of --archived, --team and --trash',
          hint: 'livediagram document ls --shared',
        });
      const found = await sharedDocuments(ctx.api, query);
      return {
        documents: documentRows(
          found.slice(0, limit),
          shortestUniquePrefixes(found.map((d) => d.id)),
        ),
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
        documents: kept.slice(0, limit).map((d) => ({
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
    // A query matches as find_documents does: each word in the name or the folder's name, at the index. Archived
    // files are in no live library: the index lists them, one page.
    const q = query?.trim() || undefined;
    const [all, found] = await Promise.all([
      archived ? [] : listAllDocuments(ctx.api),
      archived || q
        ? searchDocuments(ctx.api, q, archived ? ARCHIVED_READ_MAX : LIST_MAX_LIMIT, {
            archived,
            archivedIn: team,
          })
        : null,
    ]);
    const kept = found ?? all;
    // Refs stay unique among every document the caller reaches, so one names the same document anywhere.
    const refs = shortestUniquePrefixes([...new Set([...all, ...kept].map((d) => d.id))]);
    return {
      documents: documentRows(kept.slice(0, limit), refs),
      more: Math.max(0, kept.length - limit),
      ...(query ? { query } : {}),
    };
  },
  text: documentListText,
  quiet: ({ documents }) => documents.map((d) => d.ref),
  cli: {
    positionals: ['query'],
    examples: ['livediagram document ls', 'livediagram document ls auth --limit 5 --trash'],
    prints: 'one document a line: ref, name, library, last saved',
  },
});

export const documentView = defineVerb({
  id: 'document.view',
  summary: 'The overview: one line per tab',
  description:
    'Prints the overview view of a document: one line per tab with its counts and revision.',
  behaviour: 'read',
  input: z.object({ doc: z.string().describe('A name, id prefix or livediagram URL') }),
  output: z.object({ text: z.string() }),
  run: async (ctx, { doc }) => {
    const document = await documentOf(ctx, doc);
    const { body } = await ctx.api.text(
      `/documents/${encodeURIComponent(document.id)}?view=overview`,
    );
    return { text: body };
  },
  text: ({ text }) => [text],
  cli: {
    positionals: ['doc'],
    examples: ['livediagram document view "Auth flow"', 'livediagram document view 3f9c'],
    prints: 'the overview view',
  },
});
