// The MCP's Archived tools (docs/specs/015-api/mcp-server.md "Archived"; the index's
// liveworkspace/docs/specs/004-index/one-explorer-contracts.md "Archived"): archive_<noun> puts a file away in its
// space's Archive, unarchive_<noun> brings it back, and find_<collection>'s `archived` and `archivedIn` list what is there. Each product declares
// them from here with its own words and id key, so the four servers describe Archived the same way; the handlers are
// each MCP's, over its api's `POST /api/<collection>/:id/archive` and `/unarchive`.

import { z } from 'zod';
import { WHO_ARCHIVES } from '@liveworkspace/api-schema/archive-rules';
import { wordOf, wordsOf, type AgentProduct } from '../product';
import { mcpTool } from './tool';

export function createArchiveTools<K extends string>(product: AgentProduct, idKey: K) {
  const { cli, noun, collection } = product;
  const word = wordOf(product);
  const words = wordsOf(product);
  const id = z.string().describe(`The ${word} id.`);
  const url = z.string().describe(`Link that opens the ${word} in the ${cli} editor.`);
  const name = z.string().nullable().describe(`The ${word} name, or null if unknown.`);
  const library = z
    .string()
    .describe('Where it is now: "personal", or the name of the team whose library holds it.');

  const archiveInput = {
    [idKey]: z.string().describe(`The ${word} to archive (from find_${collection}).`),
  } as { [P in K]: z.ZodString };

  const unarchiveInput = {
    [idKey]: z
      .string()
      .describe(`The archived ${word} to move out (from find_${collection} with archived true).`),
    folderId: z
      .string()
      .optional()
      .describe(
        'A folder to move it into. A team’s folder needs its teamId too. Without either it goes to the top of its own space.',
      ),
    teamId: z.string().optional().describe('Another space to move it into: a team, or "personal".'),
  } as { [P in K]: z.ZodString } & {
    folderId: z.ZodOptional<z.ZodString>;
    teamId: z.ZodOptional<z.ZodString>;
  };

  const archive = mcpTool(`archive_${noun}`, {
    behaviour: 'destructive',
    title: `Archive a ${word}`,
    description:
      `Move a ${word} to its space's Archive, where its people still find it. It leaves every list, its links ` +
      'stop working, and its Recent, Most Used and Inbox entries go, for everyone. While archived it ' +
      `can't be read or changed; unarchive_${noun} brings it back. ${WHO_ARCHIVES}. ` +
      `A ${word} in the Trash is restored first. Confirm with the user first.`,
    inputSchema: archiveInput,
    outputSchema: {
      archived: z.literal(noun).describe(`Always "${noun}".`),
      id,
      name,
    },
  });

  const unarchive = mcpTool(`unarchive_${noun}`, {
    behaviour: 'write',
    title: `Move a ${word} out of Archived`,
    description:
      `Bring an archived ${word} back: to the top of its own space, or into the folder or space named. ` +
      `Its old share links stay gone. find_${collection} with archived true lists the archived ${words}.`,
    inputSchema: unarchiveInput,
    outputSchema: {
      unarchived: z.literal(noun).describe(`Always "${noun}".`),
      id,
      name,
      library,
      url,
    },
  });

  // What find_<collection> takes and answers besides its own fields.
  const findArchived = z
    .boolean()
    .optional()
    .describe(
      `true: only archived ${words}, from every space (never listed otherwise); library names the space.`,
    );
  const findArchivedIn = z
    .string()
    .optional()
    .describe(`Only those archived in this space: "personal", or a team's id or name.`);
  const foundArchived = z
    .literal(true)
    .optional()
    .describe(`Present when the ${word} is archived: unarchive_${noun} brings it back.`);

  // And for what others shared with the person (mcp.md "Items shared with the person").
  const findShared = z
    .boolean()
    .optional()
    .describe(`true: only ${words} others shared with the person.`);
  const foundShared = {
    shared: z.literal(true).optional().describe('Present when someone else shared it.'),
    role: z
      .enum(['view', 'participate', 'edit'])
      .optional()
      .describe('Shared: what the person may do.'),
    owner: z.string().optional().describe('Shared: whose it is, when known.'),
  };

  return {
    archive,
    unarchive,
    findArchived,
    findArchivedIn,
    foundArchived,
    findShared,
    foundShared,
  };
}
