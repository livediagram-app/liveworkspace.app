// The version verbs (docs/specs/015-api/cli.md "Commands"; docs/specs/006-document/version-history.md "MCP"): a
// tab's earlier versions, and making one the tab's content again, as the MCP's list_versions and restore_version,
// over the api's GET .../tabs/:tabId/versions and POST .../versions/:versionId/restore.

import { z } from 'zod';
import { ApiError } from '@liveworkspace/api-client';
import type { VersionListResponse, VersionRestoreResponse } from '@livedocuments/api-schema';
import { defineVerb, VerbRefusal, type VerbContext } from '../define';
import { columns, minute, tabOf, tabPath } from './shared';

// The shortest id prefix a version is named by, as a document in the Trash is.
const VERSION_PREFIX_MIN = 4;

const docArg = z.string().describe('A name, id prefix or livedocuments URL');
const tabFlag = z
  .string()
  .optional()
  .describe('A tab name or id prefix; the first tab when omitted');

const versionsPath = (documentId: string, tabId: string) =>
  `${tabPath(documentId, tabId)}/versions`;

const listedVersion = z.object({
  id: z.string(),
  rev: z.number(),
  kind: z.string(),
  name: z.string().nullable(),
  author: z.string().nullable(),
  savedAt: z.string(),
});

async function versionsOf(ctx: VerbContext, doc: string, tab: string | undefined) {
  const { document, tab: found } = await tabOf(ctx, doc, tab);
  const { versions } = await ctx.api.json<VersionListResponse>(versionsPath(document.id, found.id));
  return { document, tab: found, versions };
}

export const versionLs = defineVerb({
  id: 'version.ls',
  summary: "A tab's earlier versions, newest first",
  description:
    'Lists the versions a tab keeps: after a pause in editing (idle), before an agent changed it (agent), before a restore (restore), and named ones (manual). Each id goes to version restore.',
  behaviour: 'read',
  input: z.object({ doc: docArg, tab: tabFlag }),
  output: z.object({
    tabId: z.string(),
    tabName: z.string(),
    versions: z.array(listedVersion),
  }),
  listKey: 'versions',
  run: async (ctx, { doc, tab }) => {
    const found = await versionsOf(ctx, doc, tab);
    return {
      tabId: found.tab.id,
      tabName: found.tab.name,
      versions: found.versions.map((v) => ({
        id: v.id,
        rev: v.rev,
        kind: v.kind,
        name: v.name,
        author: v.author?.name ?? null,
        savedAt: new Date(v.savedAt).toISOString(),
      })),
    };
  },
  text: ({ versions, tabName }) =>
    versions.length
      ? columns(
          versions.map((v) => [
            `rev ${v.rev}`,
            v.kind,
            v.name === null ? '-' : JSON.stringify(v.name),
            v.author ?? '-',
            minute(Date.parse(v.savedAt)),
            v.id,
          ]),
        )
      : [`no versions of ${JSON.stringify(tabName)} yet`],
  quiet: ({ versions }) => versions.map((v) => v.id),
  cli: {
    positionals: ['doc'],
    examples: [
      'livedocuments version ls "Launch deck"',
      'livedocuments version ls 3f9c --tab Overview',
    ],
    prints: 'one version a line: revision, kind, name, author, saved time, id',
  },
});

export const versionRestore = defineVerb({
  id: 'version.restore',
  summary: 'Make an earlier version the tab’s content again',
  description:
    'Restores a version from version ls (its id, or an id prefix of at least four characters) as one changeset everyone with the tab open sees. Prints the restore that takes it back.',
  behaviour: 'destructive',
  input: z.object({
    doc: docArg,
    version: z.string().min(1).describe('The version: its id, or a unique id prefix'),
    tab: tabFlag,
  }),
  output: z.object({
    text: z.string(),
    restored: z.boolean(),
    tabId: z.string(),
    versionId: z.string(),
    rev: z.number().optional(),
    changesetId: z.string().nullable().optional(),
    undoVersionId: z.string().optional(),
  }),
  run: async (ctx, input) => {
    const { document, tab, versions } = await versionsOf(ctx, input.doc, input.tab);
    const lsHint = `list them with: livedocuments version ls ${document.id} --tab ${tab.id}`;
    const matches = versions.filter(
      (v) =>
        v.id === input.version ||
        (input.version.length >= VERSION_PREFIX_MIN && v.id.startsWith(input.version)),
    );
    if (matches.length !== 1)
      throw new VerbRefusal({
        status: 404,
        code: matches.length ? 'ambiguous' : 'not_found',
        message: matches.length
          ? `"${input.version}" matches ${matches.length} versions of ${JSON.stringify(tab.name)}`
          : `no version "${input.version}" of ${JSON.stringify(tab.name)}`,
        lines: matches.map((v) => `rev ${v.rev}  ${v.kind}  ${v.id}`),
        hint: lsHint,
      });
    const version = matches[0]!;
    let answer: VersionRestoreResponse;
    try {
      answer = await ctx.api.json<VersionRestoreResponse>(
        `${versionsPath(document.id, tab.id)}/${encodeURIComponent(version.id)}/restore`,
        { method: 'POST' },
      );
    } catch (err) {
      // Gone between the list and the restore (a version past its keep).
      if (err instanceof ApiError && err.status === 404)
        throw new VerbRefusal({
          status: 404,
          code: 'not_found',
          message: `no version "${version.id}" of ${JSON.stringify(tab.name)}`,
          hint: lsHint,
        });
      throw err;
    }
    const base = { tabId: tab.id, versionId: version.id };
    if (!answer.restored)
      return {
        ...base,
        restored: false,
        text: `= tab ${JSON.stringify(tab.name)} already holds version ${version.id} (rev ${version.rev})`,
      };
    const { rev, changesetId, undoVersionId } = answer.restored;
    return {
      ...base,
      restored: true,
      rev,
      changesetId,
      undoVersionId,
      text: [
        `~ tab ${JSON.stringify(tab.name)} restored to version ${version.id} (rev ${version.rev}) · now rev ${rev}`,
        `undo: livedocuments version restore ${document.id} ${undoVersionId} --tab ${tab.id}`,
      ].join('\n'),
    };
  },
  text: ({ text }) => [text],
  quiet: ({ undoVersionId, versionId }) => [undoVersionId ?? versionId],
  cli: {
    positionals: ['doc', 'version'],
    examples: [
      'livedocuments version restore "Launch deck" 7c1e',
      'livedocuments version restore 3f9c 7c1e2a90 --tab Overview',
    ],
    prints: '~ tab "<name>" restored, then the restore that undoes it',
  },
});
