// The image gallery's tools as every app's MCP runs them (liveworkspace/docs/specs/021-mcp/mcp.md "Contact sheets" and "An
// SVG logo"): list_images with its contact sheet, upload_image with an SVG drawn as a PNG, and delete_image. Each app hands
// in its api client, its name and its editor's fonts, and names the file by its own argument.
//
// What draws is loaded when a picture is to be drawn, not with the tools: it holds two WebAssembly modules.
import { ApiError, type ApiClient } from '@liveworkspace/api-client';
import { bytesToBase64 } from '@liveworkspace/api-kit/bytes';
import { VerbRefusal } from '@liveworkspace/agent-verbs/define';
import { CONTACT_SHEET_MAX, galleryListing } from '@liveworkspace/agent-verbs/images/gallery';
import { removeFromGallery } from '@liveworkspace/agent-verbs/images/remove';
import {
  readGalleries,
  type Gallery,
  type GalleryOf,
} from '@liveworkspace/agent-verbs/images/spaces';
import { addImage, type ImageFrom, type SvgDrawer } from '@liveworkspace/agent-verbs/images/upload';
import type { FontSource } from '@liveworkspace/agent-pictures/svg';
import { PREVIEW_FONTS_MAX, previewFonts, type PreviewFont } from './preview-fonts';
import { errorResult, textResult, type ToolResult } from './tool-result';

// How a refusal names the gallery's other tools.
export const MCP_GALLERY_WORDS = { list: 'list_images', remove: 'delete_image' };

// The family a Google Fonts spec names: "Open+Sans:wght@400;700" is Open Sans.
const familyOf = (font: PreviewFont) =>
  (font.google.split(':')[0] ?? '').replaceAll('+', ' ').toLowerCase();

// An SVG's fonts, from those the app's editor offers.
const fontsFrom =
  (table: readonly PreviewFont[]): FontSource =>
  async (families) => {
    const known = families
      .flatMap((name) => {
        const font = table.find((f) => familyOf(f) === name.toLowerCase());
        return font && font.id !== 'inter' ? [{ name, font }] : [];
      })
      .slice(0, PREVIEW_FONTS_MAX);
    return new Map(
      await Promise.all(
        known.map(async ({ name, font }) => [name, await previewFonts([font.id], [font])] as const),
      ),
    );
  };

/** Draws an SVG for upload_image, its text in the app's own `fonts` where it has them and Inter where not. */
export const svgDrawer =
  (fonts: readonly PreviewFont[]): SvgDrawer =>
  async (bytes, size) => {
    const [{ drawSvg }, { SvgRefusal }] = await Promise.all([
      import('@liveworkspace/agent-pictures/worker'),
      import('@liveworkspace/agent-pictures/svg'),
    ]);
    try {
      return await drawSvg(bytes, size, fontsFrom(fonts));
    } catch (err) {
      if (!(err instanceof SvgRefusal)) throw err;
      throw new VerbRefusal({
        status: err.code === 'svg_too_large' ? 413 : 415,
        code: err.code,
        message: err.message,
        hint: err.hint,
      });
    }
  };

export type GalleryApp<Env> = {
  // The app's name, as a refusal says it.
  product: string;
  clientFor: (env: Env, token: string) => ApiClient;
  fonts: readonly PreviewFont[];
};

type ListArgs = {
  query?: string | undefined;
  limit?: number | undefined;
  image?: boolean | undefined;
};

export function createGalleryHandlers<Env>({ product, clientFor, fonts }: GalleryApp<Env>) {
  const unavailable = `Images are not available on this ${product} server (it has no image storage).`;
  const svg = svgDrawer(fonts);

  // The caller's gallery, with its file's space's (or a space's alone), or null when this server keeps no images (a
  // deployment without R2 answers 503).
  const read = async (env: Env, token: string, of: GalleryOf = {}): Promise<Gallery[] | null> => {
    try {
      return await readGalleries(clientFor(env, token), of);
    } catch (err) {
      if (err instanceof ApiError && err.status === 503) return null;
      throw err;
    }
  };

  return {
    unavailable,
    svg,
    read,

    async list(
      env: Env,
      token: string,
      of: GalleryOf,
      { query, limit, image }: ListArgs,
    ): Promise<ToolResult> {
      const galleries = await read(env, token, of);
      if (!galleries) return errorResult(unavailable);
      const listing = galleryListing(galleries, { query, limit });
      const result = textResult(listing);
      if (!image || listing.images.length === 0) return result;
      const api = clientFor(env, token);
      const shown = listing.images.slice(0, CONTACT_SHEET_MAX);
      const { contactSheet } = await import('@liveworkspace/agent-pictures/worker');
      const { png, notDrawn } = await contactSheet(shown, async (i) => {
        const response = await api.fetch(`/images/${encodeURIComponent(shown[i]!.id)}`);
        return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
      });
      const missing = notDrawn.map(({ place, why }) => `${place} (${why})`).join(', ');
      return {
        ...result,
        content: [
          ...result.content,
          ...(missing
            ? [{ type: 'text' as const, text: `Not drawn on the sheet: ${missing}.` }]
            : []),
          { type: 'image', data: bytesToBase64(png), mimeType: 'image/png' },
        ],
      };
    },

    // As the caller, through their own api: the same auth and gallery the editor's upload uses. A refusal (too large,
    // not a picture, a private URL, a full gallery) is a tool error in words (registerTool).
    async upload(
      env: Env,
      token: string,
      from: ImageFrom,
      file: string | undefined,
    ): Promise<ToolResult> {
      return textResult(
        await addImage(clientFor(env, token), from, {
          source: 'mcp',
          words: MCP_GALLERY_WORDS,
          file,
          svg,
        }),
      );
    },

    async remove(
      env: Env,
      token: string,
      of: GalleryOf,
      { imageIds, force }: { imageIds: readonly string[]; force?: boolean | undefined },
    ): Promise<ToolResult> {
      return textResult(
        await removeFromGallery(clientFor(env, token), imageIds, {
          force: force === true,
          ...of,
        }),
      );
    },
  };
}
