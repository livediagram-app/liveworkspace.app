// `image ls|add|rm` (docs/specs/015-api/cli.md "Commands", docs/specs/009-elements/images.md "Agents"): the caller's
// image gallery, so an image element's imageId= names a picture the user uploaded; a picture added to it, from a file
// or a public https URL; pictures removed from it, never a placed one unless forced. Each is its MCP tool's
// (list_images, upload_image, delete_image), over the same shared code.
import { z } from 'zod';
import { defineVerb, VerbRefusal, type VerbContext } from '../define';
import {
  IMAGE_LIST_DEFAULT_LIMIT,
  IMAGE_LIST_MAX_LIMIT,
  galleryListing,
  sizeText,
} from '../images/gallery';
import { IMAGE_REMOVE_MAX, keptText, removeFromGallery, usedInText } from '../images/remove';
import { readGalleries } from '../images/spaces';
import { addImage, type UploadWords } from '../images/upload';
import { columns, moreLine } from '../listing';
import type { AgentProduct } from '../product';

export { sizeText };

/** The file an address names (a name, an id, a link), as every command of the product reads it. */
type ResolveFile = (ctx: VerbContext, input: string) => Promise<{ id: string }>;

export function createImageVerbs(
  { cli, noun }: Pick<AgentProduct, 'cli' | 'noun'>,
  resolveFile: ResolveFile,
) {
  const forFile = (what: string) =>
    z.string().optional().describe(`${what} (a ${noun}: its name, id prefix or link)`);
  const space = (what: string) => z.string().optional().describe(what);
  const fileOf = async (ctx: VerbContext, input: string | undefined) =>
    input === undefined ? undefined : (await resolveFile(ctx, input)).id;

  const imageLs = defineVerb({
    id: 'image.ls',
    summary: 'The image gallery',
    description:
      'Lists the pictures uploaded to the account, newest first: id, size in pixels and bytes, name and the gallery it is in. With --for, the pictures of that file’s space too; with --space, that space’s alone. An image element takes the id as imageId.',
    behaviour: 'read',
    input: z.object({
      query: z.string().optional().describe('Only images whose name holds this text'),
      for: forFile('Also list the pictures of the space this file is in'),
      space: space('A space’s id: list its pictures alone'),
      limit: z.coerce
        .number()
        .int()
        .min(1)
        .max(IMAGE_LIST_MAX_LIMIT)
        .default(IMAGE_LIST_DEFAULT_LIMIT)
        .describe('At most this many'),
    }),
    output: z.object({
      images: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          width: z.number(),
          height: z.number(),
          size: z.number(),
          uploadedAt: z.string(),
          gallery: z.string().optional(),
          teamId: z.string().optional(),
        }),
      ),
      more: z.number(),
    }),
    listKey: 'images',
    run: async (ctx, { query, limit, for: file, space: teamId }) =>
      galleryListing(await readGalleries(ctx.api, { file: await fileOf(ctx, file), teamId }), {
        query,
        limit,
      }),
    text: ({ images, more }) => [
      ...(images.length
        ? columns(
            images.map((i) => [
              i.id,
              `${i.width}x${i.height}`,
              sizeText(i.size),
              JSON.stringify(i.name),
              i.gallery ?? '',
            ]),
          )
        : [`no images; upload them in the editor, or with ${cli} image add`]),
      ...(more > 0 ? [moreLine(images.length, more, IMAGE_LIST_MAX_LIMIT, 'narrow the name')] : []),
    ],
    quiet: ({ images }) => images.map((i) => i.id),
    cli: {
      positionals: ['query'],
      examples: [`${cli} image ls`, `${cli} image ls --for Roadmap --limit 5`],
      prints: 'one image a line: id, pixels, size, name, gallery',
    },
  });

  const words: UploadWords = { list: `${cli} image ls`, remove: `${cli} image rm` };
  const listedImage = z.object({
    id: z.string(),
    name: z.string(),
    width: z.number(),
    height: z.number(),
    size: z.number(),
    uploadedAt: z.string(),
    gallery: z.string().optional(),
    teamId: z.string().optional(),
  });

  const imageAdd = defineVerb({
    id: 'image.add',
    summary: 'Upload a picture to the gallery',
    description: `Uploads a PNG, JPEG, WebP or GIF (at most 10 MB; never SVG) from a file, or from a public https URL the CLI fetches, to the account's image gallery, or with --for to the gallery of the space that file is in, and prints its id for an image element's imageId and the gallery it went to. The same bytes again print the image the gallery already holds.`,
    behaviour: 'write',
    input: z.object({
      source: z.string().describe('A file path, or a public https URL'),
      name: z
        .string()
        .optional()
        .describe('The name the gallery lists it by (default: the file name)'),
      for: forFile('The file the picture is for, whose space it goes to'),
    }),
    output: listedImage.extend({ deduped: z.boolean() }),
    run: async (ctx, { source, name, for: target }) => {
      const file = await fileOf(ctx, target);
      if (/^https?:\/\//i.test(source)) {
        return addImage(ctx.api, { url: source, name }, { source: 'cli', words, file });
      }
      if (!ctx.readBytes) {
        throw new VerbRefusal({
          status: 400,
          code: 'usage',
          message: 'this front door reads no files',
          hint: 'give a public https URL instead',
        });
      }
      const bytes = await ctx.readBytes(source);
      const fileName = name ?? source.split(/[\\/]/).pop()!;
      return addImage(ctx.api, { bytes, name: fileName }, { source: 'cli', words, file });
    },
    text: (i) => [
      `${i.deduped ? 'already in the gallery' : 'uploaded'} ${i.id} ${i.width}x${i.height} ${sizeText(i.size)} ${JSON.stringify(i.name)}${i.gallery ? ` in ${i.gallery}` : ''}`,
    ],
    quiet: (i) => [i.id],
    cli: {
      positionals: ['source'],
      examples: [
        `${cli} image add chart.png`,
        `${cli} image add https://example.com/logo.png --name Logo --for Roadmap`,
      ],
      prints: 'the image: id, pixels, size, name, gallery',
    },
  });

  const imageRm = defineVerb({
    id: 'image.rm',
    summary: 'Remove pictures from the gallery',
    description: `Removes up to ${IMAGE_REMOVE_MAX} of the account's own pictures from its image gallery, or with --space of that space's (only its admins can), by id. A picture still placed on an item is kept and named with where it is used (as is one a Library item holds, or one whose uses could not be checked), unless --force, which removes it anyway and leaves those elements showing a broken picture. There is no Trash for pictures.`,
    behaviour: 'destructive',
    input: z.object({
      ids: z.array(z.string()).min(1).max(IMAGE_REMOVE_MAX).describe('Image ids, from image ls'),
      force: z.boolean().optional().describe('Remove a picture even while items place it'),
      space: space('A space’s id: remove its pictures, as its admin'),
    }),
    output: z.object({
      results: z.array(
        z.object({
          id: z.string(),
          outcome: z.enum(['deleted', 'in_use', 'not_found', 'failed']),
          name: z.string().optional(),
          usedIn: z
            .array(z.object({ id: z.string(), name: z.string(), app: z.string() }))
            .optional(),
          reason: z.enum(['library', 'unchecked']).optional(),
        }),
      ),
      deleted: z.number(),
      kept: z.number(),
    }),
    listKey: 'results',
    run: async (ctx, { ids, force, space: teamId }) =>
      removeFromGallery(ctx.api, ids, { force: force === true, teamId }),
    text: ({ results }) =>
      results.map((r) =>
        r.outcome === 'deleted'
          ? `deleted ${r.id}${r.usedIn ? ` (it was used in ${usedInText(r.usedIn)})` : ''}`
          : r.outcome === 'in_use'
            ? `kept ${r.id}: ${keptText(r)}; --force removes it`
            : r.outcome === 'failed'
              ? `failed ${r.id}: it could not be deleted; run it again`
              : `not found ${r.id}: not in that gallery`,
      ),
    quiet: ({ results }) => results.filter((r) => r.outcome === 'deleted').map((r) => r.id),
    exitCode: ({ kept }) => (kept > 0 ? 1 : 0),
    cli: {
      positionals: ['...ids'],
      examples: [`${cli} image rm 3f9c2a1e`, `${cli} image rm 3f9c2a1e 77ab01de --force`],
      prints: 'one line per id: deleted, kept (in use), not found or failed',
    },
  });

  return { imageLs, imageAdd, imageRm };
}
