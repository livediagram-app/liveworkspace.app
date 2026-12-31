// The user's image gallery for agents (docs/specs/015-api/mcp-server.md §4.5b, docs/specs/009-elements/images.md
// "Agents"): list_images, upload_image and delete_image, each @liveworkspace/mcp-kit's own (gallery-tools.ts) with this
// app's client, fonts and argument.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { mcpDeleteImage, mcpListImages, mcpUploadImage } from '@livesites/agent-verbs/mcp';
import type { Env } from '@liveworkspace/mcp-kit/env';
import { createGalleryHandlers } from '@liveworkspace/mcp-kit/gallery-tools';
import { clientFor } from './api';
import { PREVIEW_FONT_TABLE } from './preview-fonts';
import { registerTool } from './tool-annotations';
import { requireToken } from './tool-helpers';

const gallery = createGalleryHandlers<Env>({
  product: 'livesites',
  clientFor,
  fonts: PREVIEW_FONT_TABLE,
});

export const IMAGES_UNAVAILABLE = gallery.unavailable;

export function registerImageTools(server: McpServer, env: Env): void {
  registerTool(server, env, mcpListImages, async (args, extra) =>
    gallery.list(env, requireToken(extra), { file: args.siteId, teamId: args.teamId }, args),
  );

  registerTool(server, env, mcpUploadImage, async ({ siteId, ...from }, extra) =>
    gallery.upload(env, requireToken(extra), from, siteId),
  );

  registerTool(server, env, mcpDeleteImage, async (args, extra) =>
    gallery.remove(env, requireToken(extra), { file: args.siteId, teamId: args.teamId }, args),
  );
}
