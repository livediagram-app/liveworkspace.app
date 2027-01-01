// The user's image gallery for agents (docs/specs/015-api/mcp-server.md §4.5b, docs/specs/009-elements/images.md
// "Agents"): list_images, upload_image and delete_image, each @liveworkspace/mcp-kit's own (gallery-tools.ts) with this
// app's client, fonts and argument, and the check every element-writing tool runs so an imageId names a picture
// the caller may place.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { imagesPlacedIn, unknownImageIssue } from '@livedocuments/agent-verbs';
import { mcpDeleteImage, mcpListImages, mcpUploadImage } from '@livedocuments/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { createGalleryHandlers } from '@liveworkspace/mcp-kit/gallery-tools';
import { clientFor } from './api';
import { PREVIEW_FONT_TABLE } from './preview-fonts';
import { registerTool } from './tool-annotations';
import { requireToken } from './tool-helpers';

const gallery = createGalleryHandlers<Env>({
  product: 'livedocuments',
  clientFor,
  fonts: PREVIEW_FONT_TABLE,
});

export const IMAGES_UNAVAILABLE = gallery.unavailable;

// Draws an SVG an article's Markdown names by its address, as upload_image does.
export const drawGallerySvg = gallery.svg;

// Why a tool's input cannot be written for the pictures it places, or null. `onTab`: the elements of the tab it
// changes, whose pictures it may send back whoever uploaded them (images.md "Agents"). Reads the gallery only when the
// input places any other picture, once for the whole call.
export async function imageIdIssue(
  env: Env,
  token: string,
  input: unknown,
  // The file it writes to, whose space's pictures it may place too; none while it is being created.
  file?: string,
  onTab: readonly unknown[] = [],
): Promise<string | null> {
  const held = new Set(imagesPlacedIn(onTab).map((p) => p.imageId));
  const placed = imagesPlacedIn(input).filter((p) => !held.has(p.imageId));
  if (placed.length === 0) return null;
  const galleries = await gallery.read(env, token, { file });
  if (!galleries) return IMAGES_UNAVAILABLE;
  return unknownImageIssue(placed, new Set(galleries.flatMap((g) => g.images.map((i) => i.id))));
}

export function registerImageTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpListImages, async (args, extra) =>
    gallery.list(env, requireToken(extra), { file: args.documentId, teamId: args.teamId }, args),
  );

  registerTool(server, env, mcpUploadImage, async ({ documentId, ...from }, extra) =>
    gallery.upload(env, requireToken(extra), from, documentId),
  );

  registerTool(server, env, mcpDeleteImage, async (args, extra) =>
    gallery.remove(env, requireToken(extra), { file: args.documentId, teamId: args.teamId }, args),
  );
}
