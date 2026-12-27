// Where a capture, a clip or a drop lands (extension.md "Capture", "Side panel" "Drop onto it"), written through each
// app's own api as the person, by the workspace token, the same doors their agents and the CLI use:
//   card       liveplanner     POST /api/images?p=<plan> (the picture, granted to the plan), then
//                              POST /api/projects/<plan>/items {type, fields: {title, description, attachments}, place}
//                              Undo: DELETE /api/projects/<plan>/items/<card>
//   knowledge  liveknowledge   POST /api/images (the person's Library), then
//                              PUT /api/documents/<kb>/pages/<page> {markdown, mode: 'append', picture}
//                              Undo: POST /api/documents/<kb>/changesets/<changeset>/revert
//   design     livedesign      POST /api/images, then POST /api/designs/<id>/tabs/<tab>/changesets: the picture as an
//                              image element right of the tab's content, and a sticky note with the link under it
//                              Undo: POST /api/designs/<id>/changesets/<changeset>/revert
//   diagram    livediagram     the same as a design, under /api/documents
//   doc        livedocuments   POST /api/documents/<id>/tabs/<tab>/pages {article: {markdown, mode: 'append'}}: a quote
//                              and the link (an article's Markdown holds no picture)
//                              Undo: POST /api/documents/<id>/changesets/<changeset>/revert
// The places are the person's items of each app from the index, and the parts inside them each app's api lists.
import type { Item } from '@liveworkspace/index-client';
import { APP_ITEMS } from '@liveworkspace/sites';
import { cutText } from '@liveworkspace/model-core/text-cut';
import { itemUrl } from '../shared/apps';
import {
  PLACE_APPS,
  type Place,
  type PlaceKind,
  type SendPayload,
  type SendResult,
} from '../shared/places';
import { RpcError } from '../shared/rpc';
import { fromIndex, type Api } from './api';
import { pagePassages, streamAsk, withoutCitations } from './ask';

/** The items offered for one kind, and the parts listed inside each (columns, pages, tabs). */
export const PLACE_ITEMS = 6;
export const PARTS_PER_ITEM = 8;
/** A picture lands no wider than this on a canvas, its shape kept. */
export const CANVAS_IMAGE_WIDTH = 480;
/** The gap between a tab's content and what lands beside it. */
export const CANVAS_GAP = 80;
const TITLE_MAX = 200;
/** The most a card's description holds (liveplanner's ITEM_DESCRIPTION_MAX): past it the card is refused. */
export const DESCRIPTION_MAX = 10_000;
const SUMMARY_TAG = 'From the browser';

/** What Undo takes back, by kind: everything the call needs, so it never reads the place again. */
export type Undo =
  | { kind: 'card'; planId: string; cardId: string }
  | {
      kind: 'changeset';
      app: 'liveknowledge' | 'livedesign' | 'livediagram' | 'livedocuments';
      itemId: string;
      changesetId: string;
    };

type Image = NonNullable<SendPayload['image']>;
type Uploaded = {
  id: string;
  contentType: string;
  byteSize: number;
  width: number;
  height: number;
};

// --- Small pieces --------------------------------------------------------------------------------------------------

/** A data URL's bytes and type. */
export function bytesOf(dataUrl: string): { bytes: Uint8Array; type: string } {
  const match = /^data:([^;,]+)(;base64)?,(.*)$/s.exec(dataUrl);
  if (!match) throw new RpcError('failed', 'That picture could not be read');
  const [, type, base64, data] = match as unknown as [string, string, string | undefined, string];
  if (!base64) return { bytes: new TextEncoder().encode(decodeURIComponent(data)), type };
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return { bytes, type };
}

const fileName = (title: string, type: string) =>
  `${cutText((title.trim() || 'Capture').replace(/[\\/:*?"<>|]+/g, ' '), 80)}.${type.split('/')[1] ?? 'png'}`;

/** The picture into the person's gallery through one app's upload route, its bytes judged there. */
async function upload(
  api: Api,
  app: Place['kind'],
  image: Image,
  title: string,
  query = '',
): Promise<Uploaded> {
  const { bytes, type } = bytesOf(image.dataUrl);
  const answer = await api.app<{ image: Uploaded }>(PLACE_APPS[app], `/images${query}`, {
    method: 'POST',
    raw: bytes as Uint8Array<ArrayBuffer>,
    headers: {
      'Content-Type': type,
      'X-Image-Width': String(Math.round(image.width)),
      'X-Image-Height': String(Math.round(image.height)),
      'X-Image-Original-Name': encodeURIComponent(fileName(title, type)),
    },
  });
  return answer.image;
}

/** The page's words as Markdown: the quote, the note, the summary, then the link. */
export function markdownOf(payload: SendPayload): string[] {
  const parts: string[] = [];
  const quote = payload.quote?.trim();
  if (quote)
    parts.push(
      quote
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n'),
    );
  if (payload.note?.trim()) parts.push(payload.note.trim());
  if (payload.summary?.trim()) parts.push(payload.summary.trim());
  parts.push(
    `[${(payload.title.trim() || payload.url).replace(/[[\]]/g, '')}](${payload.url.replace(/[()\s]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)})`,
  );
  return parts;
}

/** The same as plain text, for a card's description and a sticky note. */
export function plainOf(payload: SendPayload): string {
  const parts: string[] = [];
  if (payload.quote?.trim()) parts.push(`“${payload.quote.trim()}”`);
  if (payload.note?.trim()) parts.push(payload.note.trim());
  if (payload.summary?.trim()) parts.push(payload.summary.trim());
  parts.push(`${payload.title.trim() || 'Source'}\n${payload.url}`);
  return parts.join('\n\n');
}

/** A card's description: the page's words with the quote cut to fit, so a long selection still saves with its link. */
export function descriptionOf(payload: SendPayload): string {
  const whole = plainOf(payload);
  const over = whole.length - DESCRIPTION_MAX;
  if (over <= 0) return whole;
  const quote = payload.quote?.trim() ?? '';
  // One for the ellipsis the cut quote ends with.
  const kept = Math.max(0, quote.length - over - 1);
  const cut = plainOf({ ...payload, quote: kept ? `${cutText(quote, kept)}…` : null });
  return cutText(cut, DESCRIPTION_MAX);
}

const label = (place: Place) =>
  place.partName ? `${place.title} › ${place.partName}` : place.title;

/** A part id from its pieces, and back: ids never hold a newline. */
const joinPart = (...pieces: string[]) => pieces.join('\n');
const splitPart = (part: string | null) => (part ?? '').split('\n');

/** A canvas's content box: where the right edge and the top are, or null for an empty tab. */
export function contentBox(elements: unknown[]): { right: number; top: number } | null {
  let right = -Infinity;
  let top = Infinity;
  for (const el of elements) {
    const e = el as { x?: unknown; y?: unknown; width?: unknown; height?: unknown };
    if (typeof e.x !== 'number' || typeof e.y !== 'number') continue;
    right = Math.max(right, e.x + (typeof e.width === 'number' ? e.width : 0));
    top = Math.min(top, e.y);
  }
  return Number.isFinite(right) && Number.isFinite(top) ? { right, top } : null;
}

const slug = () => Math.random().toString(36).slice(2, 8).padEnd(6, '0');

// --- The places ----------------------------------------------------------------------------------------------------

type Outline = { id: string; name: string; connection?: unknown }[];

async function cardParts(api: Api, item: Item): Promise<{ part: string; partName: string }[]> {
  const plan = await api.app<{
    boards: {
      tabId: string;
      title: string;
      types: string[] | null;
      columns: { status: string; name: string }[];
    }[];
    types: readonly { id: string }[];
  }>('liveplanner', `/projects/${encodeURIComponent(item.id)}/plan`);
  const out: { part: string; partName: string }[] = [];
  const several = plan.boards.length > 1;
  for (const board of plan.boards) {
    // A board that takes no card type shows no card: nothing could land on it.
    const type = board.types === null ? plan.types[0]?.id : board.types[0];
    if (!type) continue;
    for (const column of board.columns) {
      out.push({
        part: joinPart(board.tabId, column.status, type),
        partName: several ? `${board.title} › ${column.name}` : column.name,
      });
    }
  }
  return out;
}

async function knowledgeParts(api: Api, item: Item): Promise<{ part: string; partName: string }[]> {
  const { pages } = await api.app<{ pages: { tab: string; title: string; kind?: string }[] }>(
    'liveknowledge',
    `/documents/${encodeURIComponent(item.id)}/pages`,
  );
  return pages
    .filter((p) => p.kind !== 'connected')
    .map((p) => ({ part: p.tab, partName: p.title || 'Untitled' }));
}

async function tabParts(
  api: Api,
  kind: 'design' | 'diagram' | 'doc',
  item: Item,
): Promise<{ part: string; partName: string }[]> {
  const app = PLACE_APPS[kind];
  const answer = await api.app<Record<string, { tabs?: Outline } | undefined>>(
    app,
    `/${api.itemsSegment(app)}/${encodeURIComponent(item.id)}`,
  );
  // `{ document }` or `{ design }`, by the app's word for its item.
  const tabs = answer[APP_ITEMS[app].apiNoun]?.tabs ?? [];
  // A connected tab shows another item: what landed on it would never be seen.
  return tabs
    .filter((t) => !t.connection)
    .map((t) => ({ part: t.id, partName: t.name || 'Untitled' }));
}

function partsOf(api: Api, kind: PlaceKind, item: Item) {
  if (kind === 'card') return cardParts(api, item);
  if (kind === 'knowledge') return knowledgeParts(api, item);
  return tabParts(api, kind, item);
}

// --- The writes ----------------------------------------------------------------------------------------------------

async function sendCard(api: Api, place: Place, payload: SendPayload): Promise<SendResult> {
  const [tabId = '', status = '', type = ''] = splitPart(place.part);
  if (!tabId || !status || !type) throw new RpcError('failed', 'Pick a column for the card');
  const fields: Record<string, unknown> = {
    title: cutText(payload.title.trim() || payload.url, TITLE_MAX),
    description: descriptionOf(payload),
  };
  if (payload.image) {
    const image = await upload(
      api,
      'card',
      payload.image,
      payload.title,
      `?p=${encodeURIComponent(place.itemId)}`,
    );
    fields.attachments = [
      {
        id: image.id,
        name: fileName(payload.title, image.contentType),
        size: image.byteSize,
        type: image.contentType,
        cover: true,
      },
    ];
  }
  const { item } = await api.app<{ item: { id: string } }>(
    'liveplanner',
    `/projects/${encodeURIComponent(place.itemId)}/items`,
    {
      method: 'POST',
      body: { type, fields, place: { status } },
    },
  );
  const undo: Undo = { kind: 'card', planId: place.itemId, cardId: item.id };
  return {
    link: `${itemUrl('liveplanner', place.itemId)}#t=${encodeURIComponent(tabId)}&item=${encodeURIComponent(item.id)}`,
    label: label(place),
    undo,
  };
}

async function sendKnowledge(api: Api, place: Place, payload: SendPayload): Promise<SendResult> {
  if (!place.part) throw new RpcError('failed', 'Pick a page for the section');
  const picture = payload.image
    ? await upload(api, 'knowledge', payload.image, payload.title).then((image) => ({
        imageId: image.id,
        width: image.width,
        height: image.height,
        alt: cutText(payload.title.trim(), TITLE_MAX) || 'A capture',
      }))
    : null;
  const heading = `## ${cutText((payload.title.trim() || payload.url).replaceAll('\n', ' '), TITLE_MAX)}`;
  // `[picture]` alone on its line is where the section's picture goes (send-to-knowledge.md "The door").
  const markdown = [heading, ...(picture ? ['[picture]'] : []), ...markdownOf(payload)].join(
    '\n\n',
  );
  const answer = await api.app<{ tab: { id: string }; changesetId: string | null }>(
    'liveknowledge',
    `/documents/${encodeURIComponent(place.itemId)}/pages/${encodeURIComponent(place.part)}`,
    { method: 'PUT', body: { markdown, mode: 'append', ...(picture ? { picture } : {}) } },
  );
  return {
    link: `${itemUrl('liveknowledge', place.itemId)}#t=${encodeURIComponent(place.part)}`,
    label: label(place),
    undo: answer.changesetId
      ? ({
          kind: 'changeset',
          app: 'liveknowledge',
          itemId: place.itemId,
          changesetId: answer.changesetId,
        } satisfies Undo)
      : null,
  };
}

async function sendCanvas(
  api: Api,
  place: Place & { kind: 'design' | 'diagram' },
  payload: SendPayload,
): Promise<SendResult> {
  const app = PLACE_APPS[place.kind] as 'livedesign' | 'livediagram';
  const base = `/${api.itemsSegment(app)}/${encodeURIComponent(place.itemId)}`;
  let tabId = place.part;
  if (!tabId)
    tabId = (await tabParts(api, place.kind, { id: place.itemId } as Item))[0]?.part ?? null;
  if (!tabId) throw new RpcError('not_found', 'That item has no tab to add to');
  const tabPath = `${base}/tabs/${encodeURIComponent(tabId)}`;
  const note = plainOf(payload);
  const operations: unknown[] = [];
  if (payload.image) {
    const [image, { tab }] = await Promise.all([
      upload(api, place.kind, payload.image, payload.title),
      api.app<{ tab: { elements?: unknown[] } }>(app, tabPath),
    ]);
    const box = contentBox(tab.elements ?? []);
    const scale = Math.min(1, CANVAS_IMAGE_WIDTH / Math.max(1, image.width));
    const id = `clip-${slug()}`;
    operations.push({
      op: 'add',
      element: {
        id,
        type: 'image',
        x: Math.round(box ? box.right + CANVAS_GAP : 0),
        y: Math.round(box ? box.top : 0),
        width: Math.round(image.width * scale),
        height: Math.round(image.height * scale),
        imageId: image.id,
        naturalWidth: image.width,
        naturalHeight: image.height,
        alt: cutText(payload.title.trim(), TITLE_MAX) || 'A capture',
        aspectLocked: true,
      },
    });
    operations.push({
      op: 'add',
      kind: 'sticky',
      fields: { label: note },
      place: { rel: 'below', ref: id, gap: 24 },
    });
  } else {
    // Without a placement a new element goes right of the tab's content (edit-operations.md "Placement").
    operations.push({ op: 'add', kind: 'sticky', fields: { label: note } });
  }
  const answer = await api.app<{ changeset: { id: string } | null }>(app, `${tabPath}/changesets`, {
    method: 'POST',
    body: { operations, summary: SUMMARY_TAG },
  });
  return {
    link: `${itemUrl(app, place.itemId)}#t=${encodeURIComponent(tabId)}`,
    label: label(place),
    undo: answer.changeset
      ? ({
          kind: 'changeset',
          app,
          itemId: place.itemId,
          changesetId: answer.changeset.id,
        } satisfies Undo)
      : null,
  };
}

async function sendDoc(api: Api, place: Place, payload: SendPayload): Promise<SendResult> {
  let tabId = place.part;
  if (!tabId) tabId = (await tabParts(api, 'doc', { id: place.itemId } as Item))[0]?.part ?? null;
  if (!tabId) throw new RpcError('not_found', 'That doc has no page to add to');
  const answer = await api.app<{ changesetId: string | null }>(
    'livedocuments',
    `/documents/${encodeURIComponent(place.itemId)}/tabs/${encodeURIComponent(tabId)}/pages`,
    {
      method: 'POST',
      body: { article: { markdown: markdownOf(payload).join('\n\n'), mode: 'append' } },
    },
  );
  return {
    link: `${itemUrl('livedocuments', place.itemId)}#t=${encodeURIComponent(tabId)}`,
    label: label(place),
    undo: answer.changesetId
      ? ({
          kind: 'changeset',
          app: 'livedocuments',
          itemId: place.itemId,
          changesetId: answer.changesetId,
        } satisfies Undo)
      : null,
  };
}

// --- The module ----------------------------------------------------------------------------------------------------

const isUndo = (value: unknown): value is Undo => {
  const u = value as Undo | null;
  if (u?.kind === 'card') return typeof u.planId === 'string' && typeof u.cardId === 'string';
  return (
    u?.kind === 'changeset' &&
    typeof u.itemId === 'string' &&
    typeof u.changesetId === 'string' &&
    u.app in APP_ITEMS
  );
};

export function createDestinations(api: Api) {
  return {
    /** The places of one kind: the person's items of its app (`q` searches them, `itemId` names one), each with the
     *  parts inside it a send can land in. An item whose parts can't be read is left out. */
    async places(arg: { kind: PlaceKind; q?: string; itemId?: string }): Promise<Place[]> {
      const app = PLACE_APPS[arg.kind];
      const q = arg.q?.trim();
      const items = arg.itemId
        ? [(await api.index.getItem(arg.itemId).catch(fromIndex)).item]
        : (
            await api.index
              .listItems({ view: q ? 'all' : 'recent', q: q || undefined, app, limit: PLACE_ITEMS })
              .catch(fromIndex)
          ).items;
      const listed = await Promise.all(
        items
          .filter((item) => item.app === app && item.access !== 'view')
          .slice(0, PLACE_ITEMS)
          .map(async (item) => {
            const parts = await partsOf(api, arg.kind, item).catch(() => null);
            if (!parts?.length) return [];
            return parts.slice(0, PARTS_PER_ITEM).map((p): Place => ({
              kind: arg.kind,
              itemId: item.id,
              title: item.title || 'Untitled',
              part: p.part,
              partName: p.partName,
            }));
          }),
      );
      return listed.flat();
    },

    async send(arg: { place: Place; payload: SendPayload }): Promise<SendResult> {
      const { place, payload } = arg;
      if (!payload?.url) throw new RpcError('failed', 'Nothing to send');
      if (place.kind === 'card') return sendCard(api, place, payload);
      if (place.kind === 'knowledge') return sendKnowledge(api, place, payload);
      if (place.kind === 'doc') return sendDoc(api, place, payload);
      return sendCanvas(api, place as Place & { kind: 'design' | 'diagram' }, payload);
    },

    /** Takes back what a send added: the card deleted, or the write's changeset reverted as a new one. */
    async undoSend(arg: { place: Place; undo: unknown }): Promise<void> {
      const undo = arg.undo;
      if (!isUndo(undo)) throw new RpcError('refused', 'That can’t be taken back');
      if (undo.kind === 'card') {
        await api.app(
          'liveplanner',
          `/projects/${encodeURIComponent(undo.planId)}/items/${encodeURIComponent(undo.cardId)}`,
          { method: 'DELETE' },
        );
        return;
      }
      await api.app(
        undo.app,
        `/${api.itemsSegment(undo.app)}/${encodeURIComponent(undo.itemId)}/changesets/${encodeURIComponent(undo.changesetId)}/revert`,
        {
          method: 'POST',
        },
      );
    },

    /** Two or three sentences on the page, by the platform's Ask AI; `refused` when no AI answers here. */
    async summarise(arg: { title: string; url: string; text: string }): Promise<string> {
      let text = '';
      let failed: string | null = null;
      await streamAsk(
        api,
        {
          question:
            'Summarise this page in two or three plain sentences for someone deciding whether to read it.',
          passages: pagePassages({
            title: arg.title,
            url: arg.url,
            text: arg.text,
            selection: false,
          }),
        },
        (event) => {
          if (event.type === 'delta') text += event.text;
          else if (event.type === 'done') text = event.text || text;
          else failed = event.message;
        },
      );
      if (failed !== null) throw new RpcError('refused', failed);
      const summary = withoutCitations(text);
      if (!summary) throw new RpcError('refused', 'No summary came back');
      return summary;
    },
  };
}
