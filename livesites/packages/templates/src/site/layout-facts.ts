// What a Section Library layout holds, for an agent choosing one (docs/specs/024-agents/site-for-agents.md
// "list_site_layouts"): read from the layout itself, built once with every part it could be given and once with none, so a
// layout that changes changes its facts. Only its `goodFor` line, beside it in variants/, is written by hand. Pure,
// and kept per layout.
import {
  conceptGraphicCentre,
  conceptGraphicNotes,
  conceptGraphicOf,
  conceptRowBounds,
  drawsItemLinks,
  hiddenEverywhere,
  isConnectedKind,
  PICTURE_KINDS,
  walkNodes,
  type NodeProps,
  type SectionKind,
  type SiteNode,
} from '@livesites/design/site';
import { SLOTS } from './section-kit';
import { extractContent, type ItemContent, type SectionContent } from './section-content';
import { backdropHost } from './section-backdrop';
import { groupItems, itemLimits, itemNoun } from './section-items';
import { isMediaKind, listsMedia } from './section-media';
import {
  CONCEPT_LIBRARY_KIND,
  CONNECTED_LIBRARY_KINDS,
  LIBRARY_KINDS,
  buildSection,
  sectionVariant,
  variantsOf,
} from './section-library';
import { sampleParts } from './sample-parts';
import type { SectionVariant } from './section-variant';

export type LayoutFacts = {
  /** The layout's id, as add_section's variant takes it. */
  layout: string;
  goodFor: string;
  /** How it sets its parts out, as the Section Library says it. */
  look: string;
  /** The section's own parts it draws. */
  draws: string;
  /** How many items suit it and which of their parts it draws; absent when it draws none. */
  items?: string;
  /** Parts an item can be given that it leaves out. */
  itemsLeaveOut?: string;
  /** The part set largest, and the heading when that is set small. */
  largest: string;
  /** Its picture's shape and its items' pictures', and where it is not beside the words. */
  picture?: string;
  /** Its background, when it is not the page's. */
  background?: string;
  /** The sample parts it comes with where one is left out and not given as null. */
  comesWith?: string;
};

export type LayoutKind = { kind: SectionKind; about: string; layouts: LayoutFacts[] };

const EVERY_KIND = [...LIBRARY_KINDS, ...CONNECTED_LIBRARY_KINDS, CONCEPT_LIBRARY_KIND];

// Largest first.
const SIZES = ['display', 'h1', 'h2', 'h3', 'lead', 'body', 'small', 'eyebrow'] as const;
const SIZE_WORDS: Readonly<Record<(typeof SIZES)[number], string>> = {
  display: 'display size',
  h1: 'heading 1 size',
  h2: 'heading 2 size',
  h3: 'heading 3 size',
  lead: 'lead size',
  body: 'body size',
  small: 'small',
  eyebrow: 'small',
};

const PART_OF_SLOT: Readonly<Record<string, string>> = {
  [SLOTS.eyebrow]: 'eyebrow',
  [SLOTS.heading]: 'heading',
  [SLOTS.body]: 'body',
  [SLOTS.note]: 'note',
  [SLOTS.brand]: 'brand',
  [SLOTS.itemTitle]: "items' title",
  [SLOTS.itemSubtitle]: "items' subtitle",
  [SLOTS.itemText]: "items' text",
  [SLOTS.itemMeta]: "items' meta",
  [SLOTS.itemPoint]: "items' points",
};

const GROUND: Readonly<Record<string, string>> = {
  text: "the theme's text colour, words in its background colour: dark on a light theme, light on a dark one",
  accent: "the theme's accent colour",
  surface: "the theme's surface tint",
};

// How many items the layout is built with to be read: enough for a lead and its rest, within its room.
const PROBE_ITEMS = 3;

/** Content with every part a layout could draw. */
function everyPart(v: SectionVariant): SectionContent {
  const media: Partial<NodeProps> = isMediaKind(v.kind) ? { media: v.kind } : {};
  const image = { src: '/given', alt: 'Given', ...media };
  const item = (k: number): ItemContent => ({
    title: `Title ${k}`,
    subtitle: `Subtitle ${k}`,
    text: `Text ${k}`,
    meta: `Meta ${k}`,
    icon: 'star',
    points: [`Point ${k}`],
    button: { text: `Button ${k}` },
    link: { kind: 'url', url: '/' },
    // A Media layout of one film draws its items as rows of words, one of several each with its film.
    ...(isMediaKind(v.kind) && !listsMedia(v.id) ? {} : { image }),
  });
  const count = Math.min(PROBE_ITEMS, itemLimits({ kind: v.kind, variant: v.id }).max);
  return {
    eyebrow: 'Eyebrow',
    heading: 'Heading',
    body: 'Body',
    note: 'Note',
    brand: 'Brand',
    image,
    buttons: [{ text: 'One' }, { text: 'Two' }, { text: 'Three' }],
    items: Array.from({ length: count }, (_, k) => item(k)),
    fields: [{ title: 'Field', meta: 'text' }],
  };
}

const shown = (root: SiteNode): SiteNode[] => {
  if (hiddenEverywhere(root)) return [];
  return [root, ...(root.children ?? []).flatMap(shown)];
};

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** A picture's shape in words: "4/5 (4/3 on a phone)", "a small round 64px". */
function shapeOf(n: SiteNode): string {
  const p = n.props;
  if (p.logo) return 'a logo, whole';
  if (p.imageWidth)
    return `a small ${p.radius === 'pill' ? 'round ' : ''}${p.imageWidth}px${p.radius === 'pill' ? '' : ` ${p.aspect ?? 'auto'}`}`;
  const phone = n.overrides?.phone?.aspect;
  return `${p.aspect ?? 'auto'}${phone && phone !== p.aspect ? ` (${phone} on a phone)` : ''}`;
}

const shapes = (nodes: readonly SiteNode[]) => [...new Set(nodes.map(shapeOf))].join(' and ');

const groundOf = (p: NodeProps): string | undefined =>
  p.background && 'token' in p.background ? GROUND[p.background.token] : undefined;

function pictureOf(
  kind: SectionKind,
  nodes: readonly SiteNode[],
  behind: SiteNode | null,
  bare: SiteNode[],
) {
  const own = nodes.filter((n) => n.name === SLOTS.image);
  const items = nodes.filter((n) => n.name === SLOTS.itemImage);
  const parts = [
    behind ? "fills the section's background, under a tint" : '',
    own.length ? shapes(own) : '',
    items.length ? `items' ${shapes(items)}` : '',
  ].filter(Boolean);
  if (!parts.length) return undefined;
  // What it draws in a picture's place when none is given.
  const fills = bare.some((n) => n.type === 'image') || (!!behind && !own.length);
  const chosen = (n: SiteNode) => PICTURE_KINDS.has(kind) && !n.props.imageWidth && !behind;
  const look = [...own, ...items].some(chosen)
    ? `; ${kind === 'work' ? 'whole in the frame' : 'cut to fill it'} unless content.pictures says`
    : '';
  return `${parts.join('; ')}${look}${fills ? '; draws a built-in one where none is given' : ''}`;
}

function largestOf(nodes: readonly SiteNode[]): string {
  let best: number = SIZES.length;
  const by = new Map<string, number>();
  for (const n of nodes) {
    const part = n.name ? PART_OF_SLOT[n.name] : undefined;
    const size = SIZES.indexOf(n.props.textStyle ?? 'body');
    if (!part || size < 0 || !n.props.text) continue;
    by.set(part, Math.min(by.get(part) ?? size, size));
    best = Math.min(best, size);
  }
  if (best === SIZES.length) return 'none of its own';
  const top = [...by].filter(([, size]) => size === best).map(([part]) => part);
  const heading = by.get('heading');
  const small =
    heading !== undefined && heading >= SIZES.indexOf('lead') && heading > best
      ? `; the heading is set at ${SIZE_WORDS[SIZES[heading]!]}`
      : '';
  return `${top.join(' and ')} (${SIZE_WORDS[SIZES[best]!]})${small}`;
}

function backgroundOf(root: SiteNode, nodes: readonly SiteNode[], behind: SiteNode | null) {
  if (behind) return undefined;
  const own = groundOf(root.props);
  if (own) return own;
  // A panel or a card its own words sit on, not an item's.
  const items = new Set(groupItems(root).flatMap((n) => [...walkNodes(n)].map((x) => x.id)));
  const panels = nodes.flatMap((n) =>
    n.type === 'stack' && !items.has(n.id) ? (groundOf(n.props) ?? []) : [],
  );
  if (!panels.length) return undefined;
  return `the page's, with a panel in ${[...new Set(panels)].join(' and one in ')}`;
}

const COMES: Readonly<Record<string, string>> = { image: 'a picture', rows: 'rows' };

/** What a new section of the layout is filled with where its content says nothing. */
function comesWith(v: SectionVariant): string | undefined {
  if (v.kind === 'header' || v.kind === 'footer') return "the site's own words, when it has one";
  const s = buildSection(v.id, {});
  const parts = sampleParts(s, s.root);
  const counts = new Map<string, number>();
  for (const p of parts)
    if (p.item === undefined) counts.set(p.part, (counts.get(p.part) ?? 0) + 1);
  const items = new Set(parts.flatMap((p) => p.item ?? [])).size;
  const said = [...counts].map(
    ([part, n]) => COMES[part] ?? (part === 'button' || part === 'field' ? plural(n, part) : part),
  );
  if (items) said.push(plural(items, 'item'));
  return said.length ? said.join(', ') : undefined;
}

const ITEM_PARTS = [
  'title',
  'subtitle',
  'text',
  'meta',
  'image',
  'icon',
  'points',
  'button',
  'link',
] as const;

function itemsOf(v: SectionVariant, root: SiteNode, content: SectionContent) {
  if (v.kind === 'concept') {
    const g = conceptGraphicOf(v.id);
    const { min, max } = conceptRowBounds(g);
    const centre = conceptGraphicCentre(g) ? ', and a centre label' : '';
    return {
      items: `${min} to ${max} concept rows, each label${conceptGraphicNotes(g) ? ', note' : ''}${centre}`,
    };
  }
  if (isConnectedKind(v.kind)) return { items: 'from the file it is connected to' };
  const drawn = content.items ?? [];
  if (!groupItems(root).length) return {};
  const { min, max } = itemLimits({ kind: v.kind, variant: v.id });
  const has = (k: (typeof ITEM_PARTS)[number]) =>
    k === 'link' ? drawsItemLinks(v.kind) : drawn.some((i) => i[k] !== undefined);
  // A footer column's words are drawn as its lines, its points.
  const as = (k: string) => (k === 'image' ? 'picture' : k);
  const [one, many] = itemNoun(v.kind);
  const left = ITEM_PARTS.filter((k) => !has(k) && !(k === 'text' && has('points')));
  return {
    items: `${min === max ? `${max}` : `${min} to ${max}`} ${max === 1 ? one : many}, each ${ITEM_PARTS.filter(has).map(as).join(', ')}`,
    ...(left.length ? { itemsLeaveOut: left.map(as).join(', ') } : {}),
  };
}

function read(v: SectionVariant): LayoutFacts {
  const root = v.build(everyPart(v));
  const nodes = shown(root);
  const content = extractContent(root);
  const behind = v.backdrop ? backdropHost(root) : null;
  const buttons = content.buttons?.length ?? 0;
  const draws = [
    ...(['eyebrow', 'brand', 'heading', 'body', 'note'] as const).filter((k) => content[k]),
    ...(content.image || behind ? ['picture'] : []),
    ...(buttons ? [buttons === 1 ? '1 button' : `up to ${buttons} buttons`] : []),
    ...(content.fields?.length ? ['form fields'] : []),
  ];
  const picture = pictureOf(v.kind, nodes, behind, shown(v.build({ items: [{ title: '-' }] })));
  const background = backgroundOf(root, nodes, behind);
  const comes = comesWith(v);
  return {
    layout: v.id,
    goodFor: v.goodFor,
    look: v.blurb,
    draws: draws.join(', '),
    ...itemsOf(v, root, content),
    largest: largestOf(nodes),
    ...(picture ? { picture } : {}),
    ...(background ? { background } : {}),
    ...(comes ? { comesWith: comes } : {}),
  };
}

const FACTS = new Map<string, LayoutFacts>();

/** A layout's facts, read once. */
export function layoutFacts(variantId: string): LayoutFacts | undefined {
  const known = FACTS.get(variantId);
  if (known) return known;
  const v = sectionVariant(variantId);
  if (!v) return undefined;
  const facts = read(v);
  FACTS.set(variantId, facts);
  return facts;
}

/** Every kind a layout can be asked for by, in the library's order. */
export const LAYOUT_KINDS: readonly SectionKind[] = EVERY_KIND.map((k) => k.kind);

/** The facts asked for: a kind's layouts ("features"), or one ("features.list"). A refusal in words when there is
 *  neither. */
export function layoutsNamed(name: string): LayoutKind | { unknown: string } {
  const asked = name.trim().toLowerCase();
  const [kindName = ''] = asked.split('.');
  const kind = EVERY_KIND.find((k) => k.kind === kindName);
  if (!kind)
    return { unknown: `No section kind "${name.trim()}". Kinds: ${LAYOUT_KINDS.join(', ')}.` };
  const all = variantsOf(kind.kind);
  const wanted = asked.includes('.') ? all.filter((v) => v.id === asked) : all;
  if (!wanted.length)
    return {
      unknown: `No layout "${name.trim()}". ${kind.kind} has ${all.map((v) => v.id).join(', ')}.`,
    };
  return { kind: kind.kind, about: kind.blurb, layouts: wanted.map((v) => layoutFacts(v.id)!) };
}
