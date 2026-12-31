// The Archived verbs (docs/specs/015-api/cli.md "Commands": `<noun> archive`, `<noun> unarchive`; the index's
// liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Archived"): the CLI's twins of the MCP's
// archive_<noun> and unarchive_<noun>. Archiving puts a file away in its space's Archive, out of every list, its links
// ended; unarchiving moves it back, to the top of its own space or to the folder or space named. An archived
// file reads as missing to the live sweep, so `unarchive` names it from the Archived list, as `restore` names one
// from the Trash.

import { z } from 'zod';
import type { ApiClient } from '@liveworkspace/api-client';
import { WHO_ARCHIVES } from '@liveworkspace/api-schema/archive-rules';
import { defineVerb, VerbRefusal } from '../define';
import type { FoundFile, SearchOptions } from '../find';
import { createFolderRefs, folderChoices, type FolderLibraries } from '../folders';
import { resourceOf, wordOf, wordsOf, type AgentProduct } from '../product';
import { REF_MIN_PREFIX, shortestUniquePrefixes } from '../refs';
import { isOwn, ownSpace, ownSpaceName, PERSONAL, spaceNamed } from '../spaces';

// The most the Archived list is read for a name: one page at the index (LIST_LIMIT_MAX).
export const ARCHIVED_READ_MAX = 200;

// What a file ref prints as: eight characters of its id, as every lifecycle line does.
const REF_LENGTH = 8;

export type ArchiveVerbsBinding = {
  product: AgentProduct;
  // The input key the file's positional takes (`doc`, `project`), as the product's other lifecycle verbs name it.
  arg: string;
  // The product's addressing (./addressing `resolveFile`): a name, id prefix or link of a live file.
  resolveFile: (
    api: ApiClient,
    input: string,
    host: string,
    log: (line: string) => void,
  ) => Promise<{ id: string; name: string }>;
  // The product's search (./find `searchFiles`), asked for the Archived alone.
  searchFiles: (
    api: ApiClient,
    query: string | undefined,
    limit: number,
    options?: SearchOptions,
  ) => Promise<FoundFile[]>;
  // The product's library sweep (./find `readLibraries`), for `--folder` and `--team`.
  readLibraries: (api: ApiClient) => Promise<FolderLibraries>;
};

const lineOutput = z.object({ text: z.string(), id: z.string() });
const lineText = ({ text }: { text: string }) => [text];
const quietId = ({ id }: { id: string }) => [id];

export function createArchiveVerbs({
  product,
  arg,
  resolveFile,
  searchFiles,
  readLibraries,
}: ArchiveVerbsBinding) {
  const { cli, collection } = product;
  const noun = resourceOf(product);
  const word = wordOf(product);
  const resolveFolderRef = createFolderRefs(product);
  const refOf = (id: string) => id.slice(0, REF_LENGTH);
  const door = (id: string, to: 'archive' | 'unarchive') =>
    `/${collection}/${encodeURIComponent(id)}/${to}`;
  const refOfInput = (input: Record<string, unknown>) => input[arg] as string;

  // The one archived file a reference names: its id, an id prefix, or its whole name ignoring case.
  async function archivedFileOf(api: ApiClient, ref: string): Promise<FoundFile> {
    const archived = await searchFiles(api, undefined, ARCHIVED_READ_MAX, { archived: true });
    const lower = ref.toLowerCase();
    const matches = archived.filter(
      (f) =>
        f.id === ref ||
        (ref.length >= REF_MIN_PREFIX && f.id.startsWith(ref)) ||
        f.name.toLowerCase() === lower,
    );
    if (matches.length === 1) return matches[0]!;
    const refs = shortestUniquePrefixes(archived.map((f) => f.id));
    throw new VerbRefusal({
      status: 404,
      code: matches.length ? 'ambiguous' : 'not_found',
      message: matches.length
        ? `"${ref}" matches ${matches.length} ${wordsOf(product)} in Archived`
        : `nothing in Archived matches "${ref}"`,
      lines: (matches.length ? matches : archived.slice(0, 5)).map(
        (f) => `${refs.get(f.id)}  ${JSON.stringify(f.name)}  ${f.library}`,
      ),
      hint: `${cli} ${noun} ls --archived`,
    });
  }

  // Where an unarchive goes: a folder (its team's, when it is a team's), the top of the space named, or of the file's own.
  async function destinationOf(
    api: ApiClient,
    input: { folder?: string; team?: string },
    file: FoundFile,
  ): Promise<{ folderId: string | null; teamId: string | null; where: string }> {
    if (input.folder === undefined && input.team === undefined)
      return {
        folderId: null,
        teamId: null,
        where: file.library === PERSONAL ? await ownSpaceName(api) : file.library,
      };
    if (input.folder !== undefined) {
      const libraries = await readLibraries(api);
      const folder = resolveFolderRef(folderChoices(libraries), input.folder, '--folder');
      const elsewhere = async (team: string) => !isOwn(team, await ownSpace(api));
      if (folder.teamId === null && input.team !== undefined && (await elsewhere(input.team)))
        throw new VerbRefusal({
          status: 400,
          code: 'usage',
          message: `the folder "${folder.path}" is in your own space, not a team`,
          hint: `${cli} ${noun} unarchive <${arg}> --folder ${refOf(folder.id)}`,
        });
      return { folderId: folder.id, teamId: folder.teamId, where: folder.path };
    }
    const team = await spaceNamed(api, input.team!, `${cli} folder ls`);
    return { folderId: null, teamId: team.id, where: team.name };
  }

  const archive = defineVerb({
    id: `${noun}.archive`,
    summary: `Put a ${word} away in Archived`,
    description: `Moves a ${word} to its space's Archive: out of every list, its share links ended and its Recent and Inbox entries gone for everyone. Everyone in the space still finds it there, and nobody opens or changes it until ${noun} unarchive brings it back. ${WHO_ARCHIVES}.`,
    behaviour: 'destructive',
    input: z.object({ [arg]: z.string().describe(`A name, id prefix or link of a ${word}`) }),
    output: lineOutput,
    run: async (ctx, input) => {
      const file = await resolveFile(ctx.api, refOfInput(input), ctx.host, ctx.log);
      await ctx.api.json(door(file.id, 'archive'), { method: 'POST' });
      return {
        id: file.id,
        text: `- ${noun} ${refOf(file.id)} ${JSON.stringify(file.name)} · in Archived · unarchive: ${cli} ${noun} unarchive ${file.id}`,
      };
    },
    text: lineText,
    quiet: quietId,
    cli: {
      positionals: [arg],
      examples: [`${cli} ${noun} archive "Old plan"`, `${cli} ${noun} archive 3f9c`],
      prints: `- ${noun} <ref> "<name>" · in Archived · the unarchive command`,
    },
  });

  const unarchive = defineVerb({
    id: `${noun}.unarchive`,
    summary: `Move a ${word} out of Archived`,
    description: `Brings an archived ${word} back to the top of its own space, or into the folder --folder names (a team's folder files it in that team) or the top of the space --team names. It opens again, with no share links or Recent entries from before.`,
    behaviour: 'write',
    input: z.object({
      [arg]: z.string().describe(`A name or id prefix of a ${word} in Archived`),
      folder: z
        .string()
        .optional()
        .describe('A folder to move it into: its id, id prefix, name or path'),
      team: z
        .string()
        .optional()
        .describe('Another space to move it into: a team’s id or name, or personal'),
    }),
    output: lineOutput,
    run: async (ctx, input) => {
      const file = await archivedFileOf(ctx.api, refOfInput(input));
      const to = await destinationOf(ctx.api, input, file);
      await ctx.api.json(door(file.id, 'unarchive'), {
        method: 'POST',
        body: JSON.stringify({ folderId: to.folderId, teamId: to.teamId }),
      });
      return {
        id: file.id,
        text: `+ ${noun} ${refOf(file.id)} ${JSON.stringify(file.name)} out of Archived · in ${to.where}`,
      };
    },
    text: lineText,
    quiet: quietId,
    cli: {
      positionals: [arg],
      examples: [
        `${cli} ${noun} unarchive "Old plan"`,
        `${cli} ${noun} unarchive 3f9c2a71 --folder Projects`,
      ],
      prints: `+ ${noun} <ref> "<name>" out of Archived · in <where>`,
    },
  });

  return { archive, unarchive, archivedFileOf };
}
