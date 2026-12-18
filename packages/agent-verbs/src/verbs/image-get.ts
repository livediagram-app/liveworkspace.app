// `image get` (liveworkspace/docs/specs/023-cli/cli.md "Pictures"): one picture an item holds, saved to a file as
// stored, so an agent with only a shell can see it (the one MCP's view_image, for a CLI). Read through the app's own
// picture route as the person (`GET /api/images/<id>?d=|p=`, liveworkspace/docs/specs/006-media/media.md "The picture
// read is one contract in every app"), on the profile's host only: a link on another host is refused, never followed,
// so the token goes nowhere a link points.
import { z } from 'zod';
import { ApiError } from '@liveworkspace/api-client';
import {
  imageDimensions,
  parsePictureAddress,
  pictureItemParam,
  picturePath,
  sniffMediaType,
  isAcceptedImageType,
  type MediaApp,
} from '@liveworkspace/media';
import { defineVerb, VerbRefusal, type VerbContext } from '../define';
import { sizeText } from '../images/gallery';

// The file name each stored type is saved under.
const EXTENSIONS: Readonly<Record<string, string>> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/pdf': 'pdf',
};

export type ResolvedItem = { id: string; shareCode?: string };

export type ImageGetBinding = {
  // The product's CLI, as hints print it.
  cli: string;
  // The site whose picture route this CLI reads: which item parameter it takes.
  app: MediaApp;
  // What a person calls one of the product's items, in messages.
  word: string;
  // The item an address names (a name, an id, a link, a ref of the product's own kind), as every command reads it.
  resolveItem: (ctx: VerbContext, input: string) => Promise<ResolvedItem>;
};

// Two hosts as one site, a leading `www.` ignored (as @liveworkspace/cli-kit's sameHost).
const sameHost = (a: string, b: string): boolean =>
  new URL(a).origin.replace('://www.', '://') === new URL(b).origin.replace('://www.', '://');

const usage = (message: string, hint: string) =>
  new VerbRefusal({ status: 400, code: 'usage', message, hint });

export function createImageGetVerb({ cli, app, word, resolveItem }: ImageGetBinding) {
  return defineVerb({
    id: 'image.get',
    summary: 'Save a picture an item holds to a file',
    description:
      `Saves one picture a ${word} holds (a card's screenshot, an image element's imageId, a page's picture) to a file, ` +
      `as stored, and prints its path, type, pixels and size. Give the ${word} and the picture's id or link, or the ` +
      `picture's link alone when it names its ${word} (as list commands print it). Only pictures you can see in the ` +
      'app; a link on another host is refused.',
    behaviour: 'read',
    input: z.object({
      item: z
        .string()
        .describe(`The ${word}: a name, id prefix, link or ref; or the picture's own link`),
      picture: z.string().optional().describe("The picture's id or link"),
      out: z.string().optional().describe('The file to write (default: <picture>.<ext> here)'),
    }),
    output: z.object({
      id: z.string(),
      item: z.string(),
      path: z.string(),
      type: z.string(),
      size: z.number(),
      width: z.number().nullable(),
      height: z.number().nullable(),
    }),
    run: async (ctx, { item, picture, out }) => {
      const given = picture ?? item;
      const address = parsePictureAddress(given);
      if (!address)
        throw usage(
          `${given} is not a picture's id or link`,
          `${cli} image get <${word}> <picture id>`,
        );
      if (address.origin && !sameHost(address.origin, ctx.host))
        throw usage(
          `${address.origin} is not the host this profile uses (${new URL(ctx.host).origin})`,
          `--host ${address.origin}, or: liveworkspace image get '${given}'`,
        );
      let itemId: string;
      if (picture === undefined) {
        if (!address.itemId)
          throw usage(`${item} names no ${word}`, `${cli} image get <${word}> ${address.imageId}`);
        itemId = address.itemId;
      } else {
        const resolved = await resolveItem(ctx, item);
        if (resolved.shareCode) ctx.useShareCode(resolved.shareCode);
        if (address.itemId && address.itemId !== resolved.id)
          throw usage(
            `the link names ${word} ${address.itemId}, not ${resolved.id}`,
            `${cli} image get '${picture}'`,
          );
        itemId = resolved.id;
      }
      if (!ctx.writeBytes) throw usage('this front door writes no files', 'run it from the CLI');
      const response = await ctx.api.fetch(
        picturePath(address.imageId, pictureItemParam(app), itemId),
      );
      if (response.status === 404)
        throw new VerbRefusal({
          status: 404,
          code: 'not_found',
          message: `no picture ${address.imageId} you can read in ${word} ${itemId}`,
          hint: `the picture's id as the ${word}'s listing prints it, and that ${word}`,
        });
      if (!response.ok)
        throw new ApiError(
          response.status,
          await response.text(),
          response.headers.get('Retry-After'),
        );
      const bytes = new Uint8Array(await response.arrayBuffer());
      // The bytes say what the file is, as the media service checked them on upload.
      const type = sniffMediaType(bytes) ?? 'application/octet-stream';
      const size = isAcceptedImageType(type) ? imageDimensions(bytes, type) : null;
      const path = out ?? `${address.imageId}.${EXTENSIONS[type] ?? 'bin'}`;
      await ctx.writeBytes(path, bytes);
      return {
        id: address.imageId,
        item: itemId,
        path,
        type,
        size: bytes.byteLength,
        width: size?.width ?? null,
        height: size?.height ?? null,
      };
    },
    text: (o) => [
      `saved ${o.path} ${o.type}${o.width ? ` ${o.width}x${o.height}` : ''} ${sizeText(o.size)}`,
    ],
    quiet: (o) => [o.path],
    cli: {
      positionals: ['item', 'picture'],
      flags: { out: { short: 'o' } },
      examples: [
        `${cli} image get "Bug triage" 3f9c2a1e -o shot.png`,
        `${cli} image get 'https://www.${app}/api/images/3f9c2a1e?${pictureItemParam(app)}=9b1d4e7c'`,
      ],
      prints: 'the file written: path, type, pixels, size',
    },
  });
}
