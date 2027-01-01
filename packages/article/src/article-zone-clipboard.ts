// A drawing or an object of the writing, copied, cut and pasted with it (each product's
// docs/specs/007-editor/article-pages.md "Drawings on the clipboard"). A zone's block holds none of what is drawn in it:
// its elements are the tab's own, found by where the zone stands, and they go when the block does. So a copy carries them
// on the zone's own markup, and a paste hands them back to the host, which puts copies of them in with the writing.
// What is pasted is never trusted: an envelope that does not read, and elements the host's validator refuses, are left
// out, and nothing is ever looked up by an id the clipboard names.
import { DOMParser, DOMSerializer, Fragment, Slice, type Node as PMNode } from 'prosemirror-model';
import { NodeSelection, Selection, TextSelection } from 'prosemirror-state';
import type { DirectEditorProps, EditorView } from 'prosemirror-view';
import {
  ARTICLE_ZONE_MAX,
  ARTICLE_ZONE_MIN,
  nextArticleBlockId,
  type ArticleZoneAlign,
  type ArticleZoneKind,
  type ArticleZoneWrap,
} from './article-flow';

export const ZONE_COPY_ATTR = 'data-zone-copy';
const ZONE_COPY_VERSION = 1;
/** A zone beside the text is at most this share of the text's width. */
const BESIDE_MAX_SHARE = 2 / 3;

type Box = { x: number; y: number; width: number; height: number };

/** A copied zone: how it sits in the writing, and the box its elements stood in. */
export type ZoneCopy = {
  zone: ArticleZoneKind;
  wrap: ArticleZoneWrap;
  align: ArticleZoneAlign;
  roomAbove: boolean;
  box: Box;
};

/** A pasted zone, now in the writing under `id`, its elements still to be put on the tab: they stood in `copy.box` and
 *  go into a box `scale` times it. */
export type PastedZone<E> = { id: string; copy: ZoneCopy; scale: number; elements: E[] };

/** Why a zone was left out of a paste. */
export type ZoneRefusal =
  'role' | 'table' | 'full' | 'layers' | 'other-app' | 'other-window' | 'unreadable';

const REFUSED: Readonly<Record<ZoneRefusal, (thing: string) => string>> = {
  role: (thing) => `Only an editor can paste ${thing} here.`,
  table: (thing) => `A table can’t hold ${thing}. Paste it above or below the table.`,
  full: (thing) =>
    `There’s no room left here for ${thing}. Delete something first, then paste again.`,
  layers: (thing) =>
    `Every layer is hidden or locked, so ${thing} can’t be pasted. Open one first.`,
  'other-app': (thing) => `You can’t paste ${thing} from another app here.`,
  'other-window': () => 'That copy was too big to leave its window. Paste it there, or copy less.',
  unreadable: (thing) => `We couldn’t read ${thing} you pasted. Copy it again, then paste.`,
};

export const zoneRefusalText = (why: ZoneRefusal, zone: ArticleZoneKind): string => {
  const noun = zone === 'object' ? 'object' : 'drawing';
  return REFUSED[why](
    why === 'unreadable' ? `the ${noun}` : noun === 'object' ? 'an object' : 'a drawing',
  );
};

export type ZoneClipboardHost<E> = {
  /** The app's name, which a paste must match: the apps' elements differ. */
  app: string;
  /** A zone as the tab holds it, by its block's id: its elements, able to stand on their own. Null when it has none. */
  contents: (id: string) => { copy: ZoneCopy; elements: E[] } | null;
  /** Elements as the app's own clipboard text, and back (validated; null when it does not read). */
  write: (elements: E[]) => string;
  read: (text: string) => E[] | null;
  /** The most one copy puts on the clipboard; past it the copy stays in this window. */
  most: { elements: number; bytes: number };
  /** Why `count` more elements can't go into the writing at the caret, or null. */
  refuse: (count: number, view: EditorView) => ZoneRefusal | null;
  /** The text area a pasted zone must fit. */
  textBox: () => { width: number; height: number };
  /** Writes what was typed before a paste, so the paste undoes on its own. */
  flush: () => void;
  say: (message: string) => void;
};

type Envelope = {
  v: number;
  app: string;
  copy: ZoneCopy;
  // The elements as `write` has them; absent for an empty drawing.
  elements?: string;
  // A copy too large for the clipboard: which one, and which of its zones (`kept`).
  kept?: { copy: string; zone: string };
};

// The last copy too large for the clipboard, kept for a paste in this window, as the canvas's own is.
let kept: { copy: string; zones: Map<string, unknown[]> } | null = null;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const side = (v: number) => Math.round(Math.min(ARTICLE_ZONE_MAX, Math.max(ARTICLE_ZONE_MIN, v)));

function readCopy(v: unknown): ZoneCopy | null {
  if (!isRecord(v) || !isRecord(v.box)) return null;
  const { x, y, width, height } = v.box;
  if (!finite(x) || !finite(y) || !finite(width) || !finite(height)) return null;
  if (v.zone !== 'drawing' && v.zone !== 'object') return null;
  return {
    zone: v.zone,
    wrap: v.wrap === 'left' || v.wrap === 'right' ? v.wrap : 'inline',
    align: v.align === 'left' || v.align === 'right' ? v.align : 'center',
    roomAbove: v.roomAbove === true,
    box: { x, y, width: side(width), height: side(height) },
  };
}

type Read<E> = { copy: ZoneCopy; elements: E[] } | { refused: ZoneRefusal };

/** What a pasted zone's markup carries, or why it can't be used. Never throws. */
export function readZoneCopy<E>(
  text: string | null,
  host: Pick<ZoneClipboardHost<E>, 'app' | 'read' | 'most'>,
): Read<E> {
  // The elements' text is quoted inside the envelope, so it can take up to twice its own room.
  if (!text || text.length > 2 * host.most.bytes + 2_000) return { refused: 'unreadable' };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { refused: 'unreadable' };
  }
  if (!isRecord(raw) || typeof raw.app !== 'string') return { refused: 'unreadable' };
  if (raw.app !== host.app) return { refused: 'other-app' };
  const copy = raw.v === ZONE_COPY_VERSION ? readCopy(raw.copy) : null;
  if (!copy) return { refused: 'unreadable' };
  if (raw.kept !== undefined) {
    const mine =
      isRecord(raw.kept) && kept && raw.kept.copy === kept.copy
        ? kept.zones.get(String(raw.kept.zone))
        : undefined;
    return mine ? { copy, elements: mine as E[] } : { refused: 'other-window' };
  }
  if (raw.elements === undefined) return { copy, elements: [] };
  const elements = typeof raw.elements === 'string' ? host.read(raw.elements) : null;
  return elements ? { copy, elements } : { refused: 'unreadable' };
}

/** Whether a zone may go in the middle of a block: writing that runs on (a paragraph, a quote, a list item), never a
 *  title or a heading, nor code. */
const splits = (block: PMNode): boolean =>
  !block.type.spec.code &&
  !['title', 'subtitle', 'h1', 'h2', 'h3'].includes(block.attrs.style as string);

/** Puts each zone's contents on its copied markup. */
function stampZones<E>(out: ParentNode, host: ZoneClipboardHost<E>): void {
  const zones = Array.from(out.querySelectorAll('.article-zone[data-block-id]'), (el) => {
    const id = el.getAttribute('data-block-id')!;
    const held = host.contents(id);
    return held
      ? { el, id, held, text: held.elements.length ? host.write(held.elements) : undefined }
      : null;
  }).filter((z) => z !== null);
  const count = zones.reduce((n, z) => n + z.held.elements.length, 0);
  const bytes = zones.reduce((n, z) => n + (z.text?.length ?? 0), 0);
  const tooBig = count > host.most.elements || bytes > host.most.bytes;
  const copyId = crypto.randomUUID();
  if (zones.length > 0)
    kept = tooBig
      ? { copy: copyId, zones: new Map(zones.map((z) => [z.id, z.held.elements])) }
      : null;
  for (const { el, id, held, text } of zones) {
    const envelope: Envelope = {
      v: ZONE_COPY_VERSION,
      app: host.app,
      copy: held.copy,
      ...(tooBig
        ? { kept: { copy: copyId, zone: id } }
        : text === undefined
          ? {}
          : { elements: text }),
    };
    el.setAttribute(ZONE_COPY_ATTR, JSON.stringify(envelope));
  }
  if (tooBig)
    host.say(
      `Copied ${count.toLocaleString('en')} elements: too many for the clipboard, so paste in this window.`,
    );
}

class ZoneStampingSerializer<E> extends DOMSerializer {
  private readonly inner: DOMSerializer;
  private readonly host: ZoneClipboardHost<E>;
  constructor(inner: DOMSerializer, host: ZoneClipboardHost<E>) {
    super(inner.nodes, inner.marks);
    this.inner = inner;
    this.host = host;
  }
  override serializeFragment(
    fragment: Fragment,
    options?: { document?: Document },
    target?: HTMLElement | DocumentFragment,
  ): HTMLElement | DocumentFragment {
    const out = this.inner.serializeFragment(fragment, options, target);
    stampZones(out, this.host);
    return out;
  }
}

type PasteProps = Pick<
  DirectEditorProps,
  'transformPastedHTML' | 'transformPasted' | 'handlePaste' | 'clipboardTextParser'
>;

export type ZoneClipboard<E> = {
  /** The view's props: its paste (`base`) and copy (`serializer`) with zones carried whole. */
  props: PasteProps & Pick<DirectEditorProps, 'clipboardSerializer' | 'clipboardParser'>;
  /** The zones the last paste put in the writing, each given its own id and a size that fits, the caret after the last:
   *  asked after each change of the writing, null when there are none. */
  take: (view: EditorView) => PastedZone<E>[] | null;
  /** Elements copied from a canvas put in the writing where the caret is, as a zone (`copy`) of their own: placed,
   *  refused and handed on (`take`) as a zone copied with the writing is. */
  put: (view: EditorView, zone: { copy: ZoneCopy; elements: E[] }) => void;
};

/** Zones on the clipboard for one article's view. Cutting one takes `cutsZone` too. */
export function zoneClipboard<E>(
  host: ZoneClipboardHost<E>,
  serializer: DOMSerializer,
  base: PasteProps,
  schema: PMNode['type']['schema'],
): ZoneClipboard<E> {
  // Each zone read from the paste in hand, by the stand-in id its block carries until it is taken.
  const reading = new Map<string, Read<E>>();
  // The paste held only zones that can't go in: nothing is left of it to put anywhere.
  let nothingLeft = false;
  let endsInZone = false;
  const isZone = (n: PMNode | null | undefined) => n?.type.name === 'zone';

  const parser = new DOMParser(schema, [
    {
      tag: 'div.article-zone[data-zone]',
      node: 'zone',
      getAttrs: (el) => {
        const id = `pasted-${crypto.randomUUID()}`;
        const read = readZoneCopy(el.getAttribute(ZONE_COPY_ATTR), host);
        reading.set(id, read);
        if ('refused' in read) return { id, zone: el.getAttribute('data-zone') };
        const { zone, wrap, align, roomAbove, box } = read.copy;
        return { id, zone, wrap, align, roomAbove, width: box.width, height: box.height };
      },
    },
    // The writing's own rules, which read no zone: only a paste into the writing does.
    ...DOMParser.fromSchema(schema).rules,
  ]);

  const admitted = (slice: Slice, view: EditorView): Slice => {
    nothingLeft = false;
    endsInZone = false;
    let count = 0;
    let first: { why: ZoneRefusal; zone: ArticleZoneKind } | null = null;
    const nodes: PMNode[] = [];
    slice.content.forEach((node) => {
      if (!isZone(node)) {
        nodes.push(node);
        return;
      }
      const read = reading.get(node.attrs.id as string);
      const more = read && 'elements' in read ? read.elements.length : 0;
      const why =
        !read || 'refused' in read
          ? (read?.refused ?? 'unreadable')
          : host.refuse(count + more, view);
      if (why === null) {
        count += more;
        nodes.push(node);
        return;
      }
      reading.delete(node.attrs.id as string);
      first ??= { why, zone: node.attrs.zone === 'object' ? 'object' : 'drawing' };
    });
    const last = nodes.at(-1);
    endsInZone = isZone(last);
    // Assigned in the walk, which the types can't follow.
    const said = first as { why: ZoneRefusal; zone: ArticleZoneKind } | null;
    if (!said) return slice;
    host.say(zoneRefusalText(said.why, said.zone));
    nothingLeft = nodes.length === 0;
    // An end stays open only where the node there is the one the paste opened with.
    return new Slice(
      Fragment.from(nodes),
      nodes[0] === slice.content.firstChild ? slice.openStart : 0,
      last === slice.content.lastChild ? slice.openEnd : 0,
    );
  };

  /** Where zones pasted on their own go: after a zone selected whole (copied and pasted at once, it makes a second);
   *  after a title, a heading or code the caret is in, which is never cut in two; in the place of an empty paragraph;
   *  else at the caret, the paragraph around it going on below. Picked writing gives its place, as to any paste. */
  const placeZones = (view: EditorView, zones: Fragment): void => {
    const tr = view.state.tr;
    const { selection } = view.state;
    if (selection instanceof NodeSelection && isZone(selection.node)) {
      tr.insert(selection.to, zones);
      tr.setSelection(Selection.near(tr.doc.resolve(selection.to + zones.size), -1));
    } else {
      if (!selection.empty) tr.deleteSelection();
      const { $from } = tr.selection;
      const block = $from.depth > 0 ? $from.node(1) : null;
      if (!block?.isTextblock) tr.replaceSelection(new Slice(zones, 0, 0));
      else {
        const [start, end] = [$from.before(1), $from.after(1)];
        const plain = block.type.name === 'paragraph' && (block.attrs.style ?? 'body') === 'body';
        if (plain && block.content.size === 0) tr.replaceWith(start, end, zones);
        else if (!splits(block) || $from.parentOffset === block.content.size) tr.insert(end, zones);
        else if ($from.parentOffset === 0) tr.insert(start, zones);
        else tr.split($from.pos).insert($from.pos + 1, zones);
      }
    }
    view.dispatch(tr.setMeta('paste', true).setMeta('uiEvent', 'paste'));
  };

  return {
    props: {
      ...base,
      clipboardSerializer: new ZoneStampingSerializer(serializer, host),
      clipboardParser: parser,
      transformPastedHTML: (html, view) => {
        reading.clear();
        return base.transformPastedHTML ? base.transformPastedHTML(html, view) : html;
      },
      transformPasted: (slice, view, plain) =>
        admitted(base.transformPasted ? base.transformPasted(slice, view, plain) : slice, view),
      handlePaste: (view, event, slice) => {
        if (nothingLeft && slice.size === 0) {
          nothingLeft = false;
          return true;
        }
        let zones = 0;
        slice.content.forEach((n) => {
          if (isZone(n)) zones += 1;
        });
        if (zones > 0) {
          host.flush();
          if (zones === slice.content.childCount) {
            placeZones(view, slice.content);
            return true;
          }
          // Among words too, a drawing pasted with one selected whole goes after it.
          const { selection } = view.state;
          if (selection instanceof NodeSelection && isZone(selection.node)) {
            const tr = view.state.tr.insert(selection.to, slice.content);
            tr.setSelection(Selection.near(tr.doc.resolve(selection.to + slice.content.size), -1));
            view.dispatch(tr.setMeta('paste', true).setMeta('uiEvent', 'paste'));
            return true;
          }
        }
        return base.handlePaste?.(view, event, slice) ?? false;
      },
    },
    put: (view, { copy, elements }) => {
      reading.clear();
      const id = `pasted-${crypto.randomUUID()}`;
      reading.set(id, { copy, elements });
      const { zone, wrap, align, roomAbove, box } = copy;
      const node = schema.nodes.zone!.create({
        id,
        zone,
        wrap,
        align,
        roomAbove,
        width: side(box.width),
        height: side(box.height),
      });
      const { content } = admitted(new Slice(Fragment.from(node), 0, 0), view);
      nothingLeft = false;
      if (content.size === 0) return;
      host.flush();
      placeZones(view, content);
    },
    take: (view) => {
      if (reading.size === 0) return null;
      const { doc } = view.state;
      const ids = new Set<string>();
      const found: { pos: number; node: PMNode; read: Read<E> }[] = [];
      doc.forEach((node, pos) => {
        const id = node.attrs.id as string;
        ids.add(id);
        const read = reading.get(id);
        if (read && isZone(node)) found.push({ pos, node, read });
      });
      if (found.length === 0) return null;
      reading.clear();
      const text = host.textBox();
      const tr = view.state.tr;
      const out: PastedZone<E>[] = [];
      for (const { pos, node, read } of found) {
        if ('refused' in read) continue;
        const { copy, elements } = read;
        const width = copy.wrap === 'inline' ? text.width : text.width * BESIDE_MAX_SHARE;
        const scale = Math.min(1, width / copy.box.width, text.height / copy.box.height);
        const id = nextArticleBlockId(ids);
        ids.add(id);
        tr.setNodeMarkup(pos, null, {
          ...node.attrs,
          id,
          width: side(copy.box.width * scale),
          height: side(copy.box.height * scale),
        });
        out.push({ id, copy, scale, elements });
      }
      // The caret after the last one, never on it, so typing carries on below and a second paste lands under the first.
      const last = found.at(-1)!;
      if (endsInZone) {
        const end = last.pos + last.node.nodeSize;
        if (!tr.doc.nodeAt(end)?.isTextblock) tr.insert(end, schema.nodes.paragraph!.create());
        tr.setSelection(TextSelection.create(tr.doc, end + 1));
      }
      view.dispatch(tr);
      return out;
    },
  };
}

/** Whether a change took a zone out of the writing. */
export function tookZone(before: PMNode, after: PMNode): boolean {
  const left = new Set<unknown>();
  after.forEach((n) => left.add(n.attrs.id));
  let took = false;
  before.forEach((n) => {
    if (n.type.name === 'zone' && !left.has(n.attrs.id)) took = true;
  });
  return took;
}

/** Every zone where it stands on the drawn writing, by `place`, which turns a point on screen into one on a page. */
export function zonePlaces(
  root: ParentNode,
  place: (left: number, top: number) => { index: number; x: number; y: number },
): { id: string; index: number; x: number; y: number }[] {
  return Array.from(root.querySelectorAll<HTMLElement>('.article-zone'), (el) => {
    const r = el.getBoundingClientRect();
    const at = place(r.left, r.top);
    return {
      id: el.dataset.blockId ?? '',
      index: at.index,
      x: Math.round(at.x * 2) / 2,
      y: Math.round(at.y * 2) / 2,
    };
  });
}
