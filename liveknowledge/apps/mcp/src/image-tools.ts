// The user's image gallery for agents (docs/specs/015-api/mcp-server.md §4.5b, docs/specs/009-elements/images.md
// "Agents"): list_images, upload_image and delete_image, each @liveworkspace/mcp-kit's own (gallery-tools.ts) with this
// app's client, fonts and argument.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { mcpDeleteImage, mcpListImages, mcpUploadImage } from '@liveknowledge/agent-verbs/mcp';
import { FONTS } from '@liveknowledge/document';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { createGalleryHandlers } from '@liveworkspace/mcp-kit/gallery-tools';
import { clientFor } from './api';
import { registerTool } from './tool-annotations';
import { requireToken } from './tool-helpers';

const gallery = createGalleryHandlers<Env>({
  product: 'liveknowledge',
  clientFor,
  fonts: FONTS,
});

export const IMAGES_UNAVAILABLE = gallery.unavailable;

// Draws an SVG a page's Markdown names by its address, as upload_image does.
export const drawGallerySvg = gallery.svg;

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
