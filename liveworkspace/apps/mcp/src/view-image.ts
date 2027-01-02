// view_image (liveworkspace/docs/specs/021-mcp/mcp.md "Seeing a picture"): one picture an item holds, or one of the
// person's own, shown to the model as MCP image content. Read through the app's own picture route as the person
// (`GET /api/images/<id>?d=|p=`, media.md "The picture read is one contract in every app"), so the share check is the
// one the editor's reads pass and nothing here decides who sees what. Sized for a model: at most 1600 px on the long
// edge and 3.5 MB unless the stored file is asked for.
import { bytesToBase64 } from '@liveworkspace/api-kit/bytes';
import {
  imageDimensions,
  parsePictureAddress,
  pictureItemParam,
  picturePath,
  sniffImageType,
  sniffPdf,
  type MediaApp,
} from '@liveworkspace/media';
import { pictureSvg } from '@liveworkspace/render-png/picture';
import { refusalWords } from './grants';
import { KINDS, appOfKind, parseRef, refOf, type AppId, type AppSpec } from './apps';
import type { ToolResult } from './app-client';
import type { ListedTool } from './catalogue';
import type { FolderReader } from './folder-tools';
import {
  NOT_AN_ITEM_ADDRESS,
  appOfAddress,
  isAddress,
  openAddress,
  type AppOrigins,
} from './item-links';

/** The longest edge a picture is sent at by default: Claude reads pictures at about 1568 px. Safe range 1024 to 2048. */
export const VIEW_IMAGE_LONG_EDGE_PX = 1600;
// The smaller edges tried in turn while a drawn PNG is past the byte cap.
const VIEW_IMAGE_STEP_EDGES_PX = [1200, 800] as const;
/** The most one answer's picture carries: Claude's API takes 5 MB a picture as base64, a third larger. Safe range 1
 *  to 3.75 MB. */
export const VIEW_IMAGE_RESULT_MAX_BYTES = 3.5 * 1024 * 1024;
// The most read from the route: the largest picture any tier uploads (25 MB, IMAGE_MAX_BYTES_ANY_TIER), and a little.
export const VIEW_IMAGE_READ_MAX_BYTES = 25 * 1000 * 1000 + 1024;
// The most pixels drawn down: resvg decodes the whole picture, about 4 bytes a pixel on top of its own memory
// (measured in Node: a 1.6 MP picture grew it 64 MB, 8 MP 88 MB, 12 MP 104 MB), and a Worker has 128 MB in all, so
// the previews' own budget (PREVIEW_IMAGE_BUDGET_PIXELS). Safe range 4 to 10 million.
export const VIEW_IMAGE_SHRINK_MAX_PIXELS = 8_000_000;
// The largest file drawn down: it goes into the SVG as base64 and into resvg's memory again. Safe range 4 to 10 MB.
export const VIEW_IMAGE_SHRINK_MAX_BYTES = 8 * 1024 * 1024;

/** What view_image needs from the request: the app's picture route, and the renderer that draws a picture down. */
export type PictureReader = {
  // `GET /api<path>` on the app's api, as the person. A 401 throws, judged as any app's is (app-refusal.ts).
  // `code`: the share link the item was named by.
  picture?: (spec: AppSpec, path: string, code?: string) => Promise<Response>;
  shrink?: (
    svg: string,
    maxSide: number,
  ) => Promise<{ png: Uint8Array; width: number; height: number }>;
};

export const VIEW_IMAGE_TOOL: ListedTool = {
  name: 'view_image',
  title: 'View a picture',
  description:
    'See one picture an item holds, as an image: a card’s screenshot, Designs or attachments (list_cards lists ' +
    'them), an image on a diagram, doc, design or site (its imageId), a picture on a knowledgebase page, or one of the ' +
    'person’s own (list_images). Give picture (the id, or the link a read tool lists) and ref (the item that holds ' +
    'it); a link that names its item needs no ref, and kind alone reads one of the person’s own pictures. Only ' +
    'pictures the person can see in the app. Sent at most 1600 px on its long edge unless original is true.',
  inputSchema: {
    type: 'object',
    properties: {
      picture: {
        type: 'string',
        description:
          'The picture’s id, or its link ("https://www.liveplanner.app/api/images/<id>?p=<plan>").',
      },
      ref: {
        type: 'string',
        description:
          'The item that holds it, "<kind>:<id>" (such as "plan:Ab3dE"), or its share link’s address.',
      },
      kind: {
        type: 'string',
        enum: [...KINDS],
        description: 'Without ref: the app whose gallery holds one of the person’s own pictures.',
      },
      original: {
        type: 'boolean',
        description:
          'The file as stored, not resized (refused past 3.5 MB). Default false: resized for reading.',
      },
    },
    required: ['picture'],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
};

const refused = (text: string): ToolResult => ({
  content: [{ type: 'text', text }],
  isError: true,
});

const mediaAppOf = (spec: AppSpec) => `${spec.app}.app` as MediaApp;

const megabytes = (bytes: number) => `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

// The body, or null when it runs past `max` bytes: read a chunk at a time, never more than the cap held.
async function readCapped(response: Response, max: number): Promise<Uint8Array | null> {
  if (!response.body) return new Uint8Array(0);
  const reader = response.body.getReader() as ReadableStreamDefaultReader<Uint8Array>;
  const chunks: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const read: ReadableStreamReadResult<Uint8Array> = await reader.read();
    if (read.done) break;
    const value = read.value;
    length += value.byteLength;
    if (length > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(length);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return bytes;
}

type Target = { spec: AppSpec; itemId: string | null; imageId: string };

// Which app and item the arguments name, or the refusal saying what is wrong.
function targetOf(args: Record<string, unknown>, origins?: AppOrigins): Target | ToolResult {
  const picture = typeof args.picture === 'string' ? parsePictureAddress(args.picture) : null;
  if (!picture)
    return refused(
      'picture must be a picture’s id, or the link a read tool lists ("https://www.liveplanner.app/api/images/<id>?p=<plan>").',
    );
  const hostApp = picture.origin ? appOfAddress(picture.origin, origins) : null;
  let spec: AppSpec | null;
  let itemId: string | null = null;
  if (isAddress(args.ref)) {
    // Opened below, once the app is known to be allowed: a picture's own link names its item by id.
    spec = appOfAddress(args.ref, origins);
    if (!spec) return refused(NOT_AN_ITEM_ADDRESS);
  } else if (args.ref !== undefined) {
    const parsed = parseRef(args.ref);
    if (!parsed)
      return refused(
        `ref must be "<kind>:<id>", the kind one of ${KINDS.join(', ')} (find_items answers refs).`,
      );
    spec = parsed.spec;
    itemId = parsed.id;
  } else if (args.kind !== undefined) {
    spec = typeof args.kind === 'string' ? appOfKind(args.kind) : null;
    if (!spec) return refused(`kind must be one of ${KINDS.join(', ')}.`);
  } else spec = hostApp;
  if (!spec)
    return refused(
      'Say which item holds the picture: ref ("plan:<id>"), or kind alone for one of the person’s own pictures.',
    );
  if (args.ref !== undefined && args.kind !== undefined && args.kind !== spec.kind)
    return refused(
      `ref is a ${spec.kind}, but kind is ${JSON.stringify(args.kind)}: give one of them.`,
    );
  if (hostApp && hostApp.app !== spec.app)
    return refused(
      `The link is a ${hostApp.kind}’s picture (${hostApp.app}), but ${args.ref !== undefined ? 'ref' : 'kind'} names a ${spec.kind}: give the ${hostApp.kind}’s ref, or leave ref out.`,
    );
  if (picture.itemId) {
    if (itemId !== null && itemId !== picture.itemId)
      return refused(
        `The link names ${refOf(spec, picture.itemId)}, but ref is ${refOf(spec, itemId)}: give one of them.`,
      );
    itemId = picture.itemId;
  }
  return { spec, itemId, imageId: picture.imageId };
}

// The CLI command that saves the picture to a file, for a picture too large to send.
function cliHint({ spec, itemId, imageId }: Target): string {
  return itemId
    ? `liveworkspace image get ${refOf(spec, itemId)} ${imageId}`
    : `liveworkspace image get <a ${spec.kind}'s ref> ${imageId}`;
}

type Sent = { bytes: Uint8Array; type: string; width: number | null; height: number | null };

function answer(
  target: Target,
  stored: Sent,
  sent: Sent,
  extra: { resized: boolean; note?: string },
): ToolResult {
  const value = {
    ...(target.itemId ? { ref: refOf(target.spec, target.itemId) } : { kind: target.spec.kind }),
    picture: target.imageId,
    type: stored.type,
    stored: { bytes: stored.bytes.byteLength, width: stored.width, height: stored.height },
    sent: { type: sent.type, bytes: sent.bytes.byteLength, width: sent.width, height: sent.height },
    resized: extra.resized,
    ...(extra.note ? { note: extra.note } : {}),
  };
  console.info('[mcp] view_image', {
    app: target.spec.app,
    outcome: extra.resized ? 'resized' : 'stored',
    bytes: stored.bytes.byteLength,
    width: stored.width,
    height: stored.height,
    sent: sent.bytes.byteLength,
  });
  return {
    content: [
      { type: 'text', text: JSON.stringify(value) },
      { type: 'image', data: bytesToBase64(sent.bytes), mimeType: sent.type },
    ],
    structuredContent: value,
  };
}

// The route's refusal, in words; null for a picture that came back.
function routeRefusal(target: Target, response: Response): ToolResult | null {
  if (response.ok) return null;
  console.info('[mcp] view_image', { app: target.spec.app, outcome: `http_${response.status}` });
  const where = target.itemId
    ? `in ${refOf(target.spec, target.itemId)}`
    : `in the person’s own ${target.spec.app} gallery`;
  if (response.status === 404 || response.status === 403 || response.status === 400)
    return refused(
      `No picture "${target.imageId}" this connection can read ${where}: it is not on that item, the item is not ` +
        'shared with the person, or the id is wrong. A picture on an item is read with that item’s ref.',
    );
  // The token's own 401 never gets here (server.ts): this one is the share link's.
  if (response.status === 401)
    return refused(
      `The picture is ${where}, which is behind a share password: the person opens it in the app. Never ask for the password.`,
    );
  if (response.status === 503)
    return refused(`Pictures aren’t available on ${target.spec.app} right now. Try again later.`);
  return refused(
    `Couldn’t read the picture (${target.spec.app} answered ${response.status}). Try again in a moment.`,
  );
}

/** view_image: the picture, sized for a model, or a refusal in words. */
export async function viewImage(
  ctx: PictureReader &
    FolderReader & {
      allowed: readonly AppSpec[];
      notOffered?: ReadonlySet<AppId>;
      origins?: AppOrigins;
    },
  args: Record<string, unknown>,
): Promise<ToolResult> {
  const asked = targetOf(args, ctx.origins);
  if ('content' in asked) return asked;
  const { spec } = asked;
  if (!ctx.allowed.some((a) => a.app === spec.app))
    return refused(refusalWords(spec, ctx.notOffered));
  if (!ctx.picture) return refused('Pictures can’t be read through this connection.');
  let target = asked;
  let code: string | undefined;
  if (isAddress(args.ref)) {
    if (!ctx.api) return refused('Pictures can’t be read through this connection.');
    const opened = await openAddress(ctx.api(spec), spec, args.ref);
    if ('refused' in opened) return refused(opened.refused);
    if (asked.itemId !== null && asked.itemId !== opened.id)
      return refused('The picture’s link and ref name two different items: give one of them.');
    target = { ...asked, itemId: opened.id };
    code = opened.code;
  }
  const path = picturePath(target.imageId, pictureItemParam(mediaAppOf(spec)), target.itemId);
  const response = await ctx.picture(spec, path, code);
  const refusal = routeRefusal(target, response);
  if (refusal) return refusal;
  const bytes = await readCapped(response, VIEW_IMAGE_READ_MAX_BYTES);
  if (!bytes)
    return refused(`The picture is larger than any upload: save it with ${cliHint(target)}.`);
  const type = sniffImageType(bytes);
  if (!type)
    return refused(
      `"${target.imageId}" is ${sniffPdf(bytes) ? 'a PDF' : 'a file'}, not a picture: save it with ${cliHint(target)}.`,
    );
  const size = imageDimensions(bytes, type);
  const stored: Sent = { bytes, type, width: size?.width ?? null, height: size?.height ?? null };
  const fits = (n: number) => n <= VIEW_IMAGE_RESULT_MAX_BYTES;
  const tooLarge = () =>
    refused(
      `The picture is ${megabytes(bytes.byteLength)}${size ? `, ${size.width}x${size.height} px` : ''}: ` +
        `more than the ${megabytes(VIEW_IMAGE_RESULT_MAX_BYTES)} an answer carries. ` +
        `${args.original === true ? 'Leave original out to have it resized, or save' : 'Save'} it with ${cliHint(target)}.`,
    );
  if (args.original === true)
    return fits(bytes.byteLength) ? answer(target, stored, stored, { resized: false }) : tooLarge();
  if (
    size &&
    Math.max(size.width, size.height) <= VIEW_IMAGE_LONG_EDGE_PX &&
    fits(bytes.byteLength)
  )
    return answer(target, stored, stored, { resized: false });
  const drawable =
    !!ctx.shrink &&
    !!size &&
    type !== 'image/webp' &&
    size.width * size.height <= VIEW_IMAGE_SHRINK_MAX_PIXELS &&
    bytes.byteLength <= VIEW_IMAGE_SHRINK_MAX_BYTES;
  if (drawable) {
    try {
      const svg = pictureSvg(bytes, type, size.width, size.height);
      for (const edge of [VIEW_IMAGE_LONG_EDGE_PX, ...VIEW_IMAGE_STEP_EDGES_PX]) {
        const drawn = await ctx.shrink!(svg, edge);
        if (fits(drawn.png.byteLength))
          return answer(
            target,
            stored,
            { bytes: drawn.png, type: 'image/png', width: drawn.width, height: drawn.height },
            { resized: true },
          );
      }
    } catch (err) {
      // A picture the renderer can't draw is sent as stored when it fits, as one it never tries.
      console.warn('[mcp] view_image draw failed', { app: spec.app, err: String(err) });
    }
  }
  if (!fits(bytes.byteLength)) return tooLarge();
  return answer(target, stored, stored, {
    resized: false,
    note:
      type === 'image/webp'
        ? 'Sent as stored: a WebP is not resized here.'
        : 'Sent as stored: too large to resize here.',
  });
}
