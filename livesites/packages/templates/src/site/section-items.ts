// A section's items as a list people and agents change (docs/specs/030-site/section-library.md "Items"): the nodes
// named `Item` (a feature, a plan, a question, a footer column ...), a form's nodes named `Field`, and the section's
// own paragraphs (`Body`) and buttons (`Button`), each group added
// to, duplicated, removed and reordered within its layout's fewest and most. Pure edits of a site, so the editor's
// commit makes each one undo step that reaches the room, and agents' change_site applies the same ones.
//
// Most layouts set their items side by side in one group: there only the nodes moved, added or removed change, so a
// person's own styling of an item goes with it, and a layout's rules between items stay one between each pair. The
// spotlight layouts (Bento, Feature, Mosaic, Spotlight) build their places from the count, the first large: an item
// change there builds the section again in its own layout from its content, as Swap Layout does.
import {
  SITE_LIMITS,
  cloneTree,
  countNodes,
  isConnectedKind,
  sectionRoot,
  siteNodeId,
  updateSectionTree,
  type SectionKind,
  type Site,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';
import { SLOTS } from './section-kit';
import { extractContent, type ItemContent, type SectionContent } from './section-content';
import { KEPT_GROUP, keepLeftovers } from './section-keep';
import { fillFromSample, sampleContent, sectionVariant } from './section-library';
import { MOST_BUTTONS, mostParagraphs, ownSlotNodes } from './section-more';
import { newLogoImage } from './logo-items';
import { NEW_POINT, POINT_LIMITS, pointNoun, pointRows, setPointWords } from './section-points';

/** A section's repeating groups: its items, a contact form's fields, and its own paragraphs and buttons. */
export const ITEM_GROUPS = ['items', 'fields', 'paragraphs', 'buttons'] as const;
/** The section's groups, and `points`: the list inside one item (a plan's features), scoped to that item. */
export type ItemGroup = (typeof ITEM_GROUPS)[number] | 'points';

const SLOT: Record<(typeof ITEM_GROUPS)[number], string> = {
  items: SLOTS.item,
  fields: SLOTS.field,
  paragraphs: SLOTS.body,
  buttons: SLOTS.button,
};

/** The groups of a section's own nodes, not its items': its paragraphs and buttons. */
const isOwnGroup = (group: ItemGroup) => group === 'paragraphs' || group === 'buttons';

export type ItemLimits = { min: number; max: number };

/** What a kind's items are, one and many, lower case ("plan", "plans"). */
const NOUNS: Partial<Record<SectionKind, [string, string]>> = {
  features: ['feature', 'features'],
  work: ['project', 'projects'],
  gallery: ['picture', 'pictures'],
  testimonials: ['quote', 'quotes'],
  team: ['person', 'people'],
  pricing: ['plan', 'plans'],
  faq: ['question', 'questions'],
  contact: ['detail', 'details'],
  logos: ['logo', 'logos'],
  stats: ['figure', 'figures'],
  footer: ['column', 'columns'],
  header: ['link', 'links'],
};

export function itemNoun(kind: SectionKind, group: ItemGroup = 'items'): [string, string] {
  if (group === 'fields') return ['field', 'fields'];
  if (group === 'paragraphs') return ['paragraph', 'paragraphs'];
  if (group === 'buttons') return ['button', 'buttons'];
  if (group === 'points') return pointNoun(kind);
  return NOUNS[kind] ?? ['item', 'items'];
}

const KIND_LIMITS: Partial<Record<SectionKind, ItemLimits>> = {
  features: { min: 1, max: 9 },
  work: { min: 1, max: 12 },
  gallery: { min: 1, max: 24 },
  testimonials: { min: 1, max: 9 },
  team: { min: 1, max: 16 },
  pricing: { min: 1, max: 4 },
  faq: { min: 1, max: 20 },
  contact: { min: 1, max: 6 },
  logos: { min: 1, max: 18 },
  stats: { min: 1, max: 8 },
  footer: { min: 1, max: 4 },
};

// Where a layout's room differs from its kind's.
const VARIANT_LIMITS: Record<string, ItemLimits> = {
  'features.steps': { min: 1, max: 6 },
  'gallery.strip': { min: 1, max: 12 },
  'testimonials.single': { min: 1, max: 1 },
  'testimonials.centred': { min: 1, max: 1 },
  'testimonials.photo': { min: 1, max: 1 },
  'pricing.table': { min: 1, max: 8 },
  'pricing.simple': { min: 1, max: 8 },
  'pricing.menu': { min: 1, max: 8 },
  'contact.directory': { min: 1, max: 12 },
  'footer.columns': { min: 1, max: 3 },
};

const FIELD_LIMITS: ItemLimits = { min: 1, max: 8 };
// A section built by hand or by AI, from no layout: room for a list, never none.
const ANY_LIMITS: ItemLimits = { min: 1, max: 24 };

/** A layout's fewest and most of a group (its variant's, else its kind's). */
export function itemLimits(
  section: Pick<SiteSection, 'kind' | 'variant'>,
  group: ItemGroup = 'items',
): ItemLimits {
  if (group === 'fields') return FIELD_LIMITS;
  if (group === 'points') return POINT_LIMITS;
  if (group === 'paragraphs') return { min: 1, max: mostParagraphs(section.kind) };
  if (group === 'buttons') return { min: 1, max: mostButtons(section.variant) };
  return (
    (section.variant ? VARIANT_LIMITS[section.variant] : undefined) ??
    KIND_LIMITS[section.kind] ??
    ANY_LIMITS
  );
}

const BUTTON_ROOM = new Map<string, number>();

/** How many buttons a layout lays out: built with the most a section has, the ones it draws. A section from no layout
 *  has room for the most. */
function mostButtons(variantId: string | undefined): number {
  const v = sectionVariant(variantId);
  if (!v) return MOST_BUTTONS;
  const known = BUTTON_ROOM.get(v.id);
  if (known !== undefined) return known;
  const buttons = Array.from({ length: MOST_BUTTONS }, (_, i) => ({ text: `Button ${i + 1}` }));
  const drawn = ownSlotNodes(v.build({ ...sampleContent(v.kind), buttons }), SLOTS.button).length;
  const room = Math.max(1, Math.min(MOST_BUTTONS, drawn));
  BUTTON_ROOM.set(v.id, room);
  return room;
}

// --- Reading -------------------------------------------------------------------------------------------------------

/** A group's items in the order the page shows them, leaving out what Swap Layout keeps hidden. For `points`, `root`
 *  is the item whose points they are. */
export function groupItems(root: SiteNode, group: ItemGroup = 'items'): SiteNode[] {
  if (group === 'points') return pointRows(root)?.rows ?? [];
  const slot = SLOT[group];
  if (isOwnGroup(group)) return ownSlotNodes(root, slot);
  const out: SiteNode[] = [];
  const walk = (n: SiteNode) => {
    for (const c of n.children ?? []) {
      if (c.name === KEPT_GROUP) continue;
      if (c.name === slot) out.push(c);
      else walk(c);
    }
  };
  walk(root);
  return out;
}

export type ItemHit = {
  group: ItemGroup;
  id: string;
  index: number;
  /** For a point, the item whose points they are. */
  scope?: string;
};

/** The item a node is, or is inside: its group, id and place. Null for a node in no item. With `nested`, a point of an
 *  item's list (a plan's feature), or a node inside one, is that point, its item its scope. */
export function itemOfNode(
  root: SiteNode,
  nodeId: string,
  opts: { nested?: boolean } = {},
): ItemHit | null {
  const path: SiteNode[] = [];
  const find = (n: SiteNode): boolean => {
    path.push(n);
    if (n.id === nodeId) return true;
    for (const c of n.children ?? []) if (find(c)) return true;
    path.pop();
    return false;
  };
  if (!find(root)) return null;
  if (path.some((n) => n.name === KEPT_GROUP)) return null;
  if (opts.nested) {
    const at = path.findLastIndex((n) => n.name === SLOTS.item);
    const rows = at >= 0 ? groupItems(path[at]!, 'points') : [];
    for (let i = path.length - 1; i > at && rows.length; i--) {
      const index = rows.findIndex((r) => r.id === path[i]!.id);
      if (index >= 0) return { group: 'points', id: rows[index]!.id, index, scope: path[at]!.id };
    }
  }
  for (let i = path.length - 1; i > 0; i--) {
    const n = path[i]!;
    for (const group of ITEM_GROUPS) {
      if (n.name !== SLOT[group]) continue;
      const index = groupItems(root, group).findIndex((x) => x.id === n.id);
      if (index >= 0) return { group, id: n.id, index };
    }
  }
  return null;
}

const firstLine = (s: string | undefined) => (s ?? '').split('\n')[0]!.trim();

/** An item's name in a list: its title, else its words, else its picture's description. Empty when it has none. */
export function itemLabel(item: SiteNode): string {
  if (item.type === 'field' || item.name === SLOTS.body || item.name === SLOTS.button)
    return firstLine(item.props.text);
  const bySlot = new Map<string, string>();
  const walk = (n: SiteNode) => {
    if (n.props.hidden === true && n !== item) return;
    const value = n.type === 'image' ? firstLine(n.props.alt) : firstLine(n.props.text);
    if (n.name && value && !bySlot.has(n.name)) bySlot.set(n.name, value);
    for (const c of n.children ?? []) walk(c);
  };
  walk(item);
  for (const slot of [
    SLOTS.itemTitle,
    SLOTS.itemPoint,
    SLOTS.itemText,
    SLOTS.itemMeta,
    SLOTS.itemImage,
    SLOTS.itemButton,
  ])
    if (bySlot.get(slot)) return bySlot.get(slot)!;
  return '';
}

export type SectionItems = {
  group: ItemGroup;
  /** The items' node ids, in order. */
  ids: string[];
  /** Each item's name ("Complete"), or "" when it has none. */
  labels: string[];
  limits: ItemLimits;
  /** One and many ("plan", "plans"). */
  noun: [string, string];
  /** For `points`, the item whose points they are. */
  scope?: string;
};

/** The groups a section's items can be changed in, items first. None for a connected section, or one with none.
 *  With `within` (an item's id), that item's points follow its items, when it has any. */
export function sectionItemGroups(
  site: Site,
  section: SiteSection,
  opts: { within?: string | null } = {},
): SectionItems[] {
  if (isConnectedKind(section.kind)) return [];
  const root = sectionRoot(site, section);
  const out: SectionItems[] = [];
  for (const group of ITEM_GROUPS) {
    const items = groupItems(root, group);
    if (!items.length) continue;
    out.push({
      group,
      ids: items.map((n) => n.id),
      labels: items.map(itemLabel),
      limits: itemLimits(section, group),
      noun: itemNoun(section.kind, group),
    });
    if (group !== 'items' || !opts.within) continue;
    const owner = items.find((n) => n.id === opts.within);
    const points = owner ? groupItems(owner, 'points') : [];
    if (points.length)
      out.push({
        group: 'points',
        ids: points.map((n) => n.id),
        labels: points.map(itemLabel),
        limits: POINT_LIMITS,
        noun: pointNoun(section.kind),
        scope: owner!.id,
      });
  }
  return out;
}

// --- How a layout sets its items -----------------------------------------------------------------------------------

type Shape = {
  /** Items in more than one group (a spotlight's large first and small rest, a mosaic's rows): built from the count. */
  spread: boolean;
  /** A rule between each pair of items (and round them, where the layout has one at its ends). */
  ruled: boolean;
  /** A grid whose columns are its count (Pricing's Cards): they follow it, up to four. */
  columnsFollow: boolean;
};

const SHAPES = new Map<string, Shape>();
const MOST_COLUMNS = 4;

const parentOf = (root: SiteNode, id: string): SiteNode | null => {
  for (const c of root.children ?? []) {
    if (c.id === id) return root;
    const hit = parentOf(c, id);
    if (hit) return hit;
  }
  return null;
};

/** Whether `items` (siblings under `parent`) have a rule between each pair. */
function ruledIn(parent: SiteNode, items: SiteNode[]): boolean {
  const kids = parent.children ?? [];
  const at = items.map((it) => kids.indexOf(it));
  if (at.some((i) => i < 0)) return false;
  if (items.length === 1) return kids[at[0]! - 1]?.type === 'divider';
  for (let k = 1; k < at.length; k++) {
    if (at[k]! - at[k - 1]! !== 2 || kids[at[k]! - 1]?.type !== 'divider') return false;
  }
  return true;
}

function sampleItems(kind: SectionKind, n: number): ItemContent[] {
  const base = sampleContent(kind).items ?? [{ title: 'Item' }];
  return Array.from({ length: n }, (_, i) => ({ ...base[i % base.length]! }));
}

/** How a variant sets its items, read from the variant built with two, three and four of its kind's sample items. */
function variantShape(variantId: string): Shape | null {
  const cached = SHAPES.get(variantId);
  if (cached) return cached;
  const v = sectionVariant(variantId);
  if (!v) return null;
  const built = (n: number) => v.build({ ...sampleContent(v.kind), items: sampleItems(v.kind, n) });
  const four = built(4);
  const items = groupItems(four);
  const parents = new Set(items.map((it) => parentOf(four, it.id)?.id));
  const parent = items[0] ? parentOf(four, items[0].id) : null;
  const follows = [2, 3].every((n) => {
    const root = built(n);
    const first = groupItems(root)[0];
    const p = first ? parentOf(root, first.id) : null;
    return p?.props.direction === 'grid' && p.props.columns === n;
  });
  const shape: Shape = {
    spread: parents.size > 1,
    ruled: !!parent && items.length > 1 && ruledIn(parent, items),
    columnsFollow: follows,
  };
  SHAPES.set(variantId, shape);
  return shape;
}

/** A section's shape: its variant's, else read from its own tree. */
function shapeOf(section: SiteSection, root: SiteNode, items: SiteNode[]): Shape {
  const known = section.variant ? variantShape(section.variant) : null;
  if (known) return known;
  const parents = new Set(items.map((it) => parentOf(root, it.id)?.id));
  const parent = items[0] ? parentOf(root, items[0].id) : null;
  return {
    spread: false,
    ruled: parents.size === 1 && !!parent && ruledIn(parent, items),
    columnsFollow: false,
  };
}

// --- Placeholders --------------------------------------------------------------------------------------------------

const PLACEHOLDER: Partial<Record<SectionKind, ItemContent>> = {
  features: { title: 'New Feature', text: 'A line on what it does, and why it matters.' },
  work: { title: 'New Project', meta: 'Year · Kind', text: 'A line on the project.' },
  gallery: { title: 'New Picture', text: 'A line about the picture.' },
  testimonials: {
    text: 'What they said, in their own words.',
    title: 'Their Name',
    meta: 'Their role',
  },
  team: { title: 'New Person', meta: 'Their role', text: 'A line about them.' },
  pricing: {
    title: 'New Plan',
    meta: 'Price',
    text: 'What this plan includes.',
    points: ['One thing it includes', 'Another thing it includes', 'A third thing'],
    button: { text: 'Choose Plan' },
  },
  faq: { title: 'New Question', text: 'The answer, in a sentence or two.' },
  contact: { title: 'New Detail', text: 'How to reach you' },
  logos: { title: 'New Logo' },
  stats: { title: '00', text: 'What the figure counts' },
  footer: { title: 'New Column', text: 'A link\nAnother link' },
};

/** The words a new item of a kind starts with. */
export function placeholderItem(kind: SectionKind): ItemContent {
  return PLACEHOLDER[kind] ?? { title: 'New Item', text: 'A line about it.' };
}

/** An item's slot nodes set to `content`: words, picture, icon, points and button. A picture or button the content
 *  does not name keeps its sibling's art and loses its address and link when `fresh` (a new item). */
function fillItem(item: SiteNode, content: ItemContent, fresh: boolean): SiteNode {
  const points = content.points;
  const set = (n: SiteNode): SiteNode => {
    const props = { ...n.props };
    switch (n.name) {
      case SLOTS.itemTitle:
        if (content.title !== undefined) props.text = content.title;
        break;
      case SLOTS.itemText:
        if (content.text !== undefined) props.text = content.text;
        break;
      case SLOTS.itemMeta:
        if (content.meta !== undefined) props.text = content.meta;
        break;
      case SLOTS.itemImage:
        if (content.image) {
          delete props.src;
          delete props.alt;
          if (content.image.src) props.src = content.image.src;
          if (content.image.alt) props.alt = content.image.alt;
          if (content.image.art) props.art = content.image.art;
          if (content.image.mark && props.logo) props.mark = content.image.mark;
        } else if (fresh) {
          delete props.src;
          delete props.alt;
        }
        break;
      case SLOTS.itemIcon:
        if (content.icon) props.icon = content.icon;
        break;
      case SLOTS.itemButton:
        if (content.button?.text) props.text = content.button.text;
        if (content.button?.link) props.link = content.button.link;
        else if (fresh) delete props.link;
        break;
    }
    if (fresh && n.type === 'link' && n.name === SLOTS.item && !content.link) delete props.link;
    const children = n.children?.map(set);
    return { ...n, props, ...(children ? { children } : {}) };
  };
  let out = set(item);
  if (fresh && item.props.link && !content.link) {
    const { link: _gone, ...rest } = out.props;
    out = { ...out, props: rest };
  }
  if (content.link) out = { ...out, props: { ...out.props, link: content.link } };
  return points ? withPoints(out, points) : out;
}

/** An item's points as `points`: each point's words set, the last point's row copied for more, the last rows taken
 *  off for fewer. */
function withPoints(item: SiteNode, points: string[]): SiteNode {
  if (!points.length) return item;
  const found = pointRows(item);
  if (!found) return item;
  const { holder, rows } = found;
  const kids = holder.children ?? [];
  const next = points.map((words, i) =>
    setPointWords(i < rows.length ? rows[i]! : cloneTree(rows[rows.length - 1]!), words),
  );
  const first = kids.indexOf(rows[0]!);
  const others = kids.filter((c) => !rows.includes(c));
  const children = [...others.slice(0, first), ...next, ...others.slice(first)];
  const swap = (n: SiteNode): SiteNode =>
    n.id === holder.id
      ? { ...n, children }
      : n.children
        ? { ...n, children: n.children.map(swap) }
        : n;
  return swap(item);
}

/** A field made new: its label, a line of text, no placeholder of its own. */
function freshField(field: SiteNode, content: ItemContent): SiteNode {
  const kinds = ['text', 'email', 'textarea', 'select'] as const;
  const kind = kinds.find((k) => k === content.meta) ?? 'text';
  const { placeholder: _gone, ...rest } = field.props;
  return {
    ...field,
    props: {
      ...rest,
      text: content.title ?? 'New Field',
      fieldKind: kind,
      ...(content.text ? { placeholder: content.text } : {}),
    },
  };
}

/** The words a new paragraph starts with. */
export const NEW_PARAGRAPH = 'Another paragraph, with words to replace.';
/** What a new button reads. */
export const NEW_BUTTON = 'New Button';

/** A paragraph or button made new: its sibling's style, placeholder words (or `content`'s), and no link until set. */
function freshOwn(n: SiteNode, group: ItemGroup, content: ItemContent): SiteNode {
  const { link: _gone, ...props } = n.props;
  if (group === 'paragraphs')
    return { ...n, props: { ...props, text: content.text ?? content.title ?? NEW_PARAGRAPH } };
  const link = content.button?.link ?? content.link;
  return {
    ...n,
    props: {
      ...props,
      text: content.button?.text || content.title || NEW_BUTTON,
      ...(link ? { link } : {}),
    },
  };
}

// --- The sibling a new item copies -----------------------------------------------------------------------------------

const CONTENT_KEYS = new Set(['text', 'src', 'alt', 'link', 'icon', 'art', 'mark', 'placeholder']);
function signature(n: SiteNode): string {
  const props = Object.entries(n.props).filter(([k]) => !CONTENT_KEYS.has(k));
  return `${n.type}:${n.name ?? ''}:${JSON.stringify(props)}:${JSON.stringify(n.overrides ?? {})}(${(n.children ?? []).map(signature).join(',')})`;
}

/** The item a new one at `at` copies: its neighbour (the one before, else after), unless that one is styled unlike
 *  most (a featured plan), when the nearest typical one. */
function templateFor(items: SiteNode[], at: number): SiteNode {
  const sigs = items.map(signature);
  const tally = new Map<string, number>();
  for (const s of sigs) tally.set(s, (tally.get(s) ?? 0) + 1);
  const top = Math.max(...tally.values());
  const typical = (i: number) => tally.get(sigs[i]!) === top;
  const near = Math.max(0, Math.min(items.length - 1, at - 1));
  for (let d = 0; d < items.length; d++) {
    for (const i of [near - d, near + d]) {
      if (i >= 0 && i < items.length && typical(i)) return items[i]!;
    }
  }
  return items[near]!;
}

// --- Edits -----------------------------------------------------------------------------------------------------------

export type ItemEdit = { site: Site; id: string | null };

type Plan = {
  section: SiteSection;
  root: SiteNode;
  items: SiteNode[];
  shape: Shape;
  limits: ItemLimits;
};

/** The item `nodeId` is, or is inside, in the section's tree. */
function ownerItem(root: SiteNode, nodeId: string): SiteNode | null {
  const hit = itemOfNode(root, nodeId);
  if (!hit || hit.group !== 'items') return null;
  return groupItems(root).find((n) => n.id === hit.id) ?? null;
}

/** A group's plan. For `points`, `anchor` names the item whose points they are, or a point or a node inside one. */
function planOf(site: Site, sectionId: string, group: ItemGroup, anchor?: string): Plan | null {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section || isConnectedKind(section.kind)) return null;
  const root = sectionRoot(site, section);
  if (group === 'points') {
    const owner = anchor ? ownerItem(root, anchor) : null;
    const items = owner ? groupItems(owner, 'points') : [];
    if (!owner || !items.length) return null;
    const shape = { spread: false, ruled: false, columnsFollow: false };
    return { section, root, items, shape, limits: POINT_LIMITS };
  }
  const items = groupItems(root, group);
  if (!items.length) return null;
  // A form's fields, and a section's paragraphs and buttons, always sit in one group, side by side.
  const shape =
    group !== 'items'
      ? { spread: false, ruled: false, columnsFollow: false }
      : shapeOf(section, root, items);
  return { section, root, items, shape, limits: itemLimits(section, group) };
}

/** `fn` on the children of the node holding `anchor`, written back into the section's tree. */
function inParentOf(
  site: Site,
  sectionId: string,
  anchorId: string,
  fn: (children: SiteNode[], parent: SiteNode) => SiteNode[],
): Site {
  return updateSectionTree(site, sectionId, (root) => {
    const swap = (n: SiteNode): SiteNode => {
      if (n.children?.some((c) => c.id === anchorId)) {
        const children = fn([...n.children], n);
        return { ...n, children };
      }
      if (!n.children) return n;
      const children = n.children.map(swap);
      return children.some((c, i) => c !== n.children![i]) ? { ...n, children } : n;
    };
    return swap(root);
  });
}

/** A grid whose columns are its count follows a new count (up to four). */
function followColumns(site: Site, plan: Plan, anchorId: string, count: number): Site {
  if (!plan.shape.columnsFollow) return site;
  const parent = parentOf(plan.root, anchorId);
  if (!parent || parent.props.direction !== 'grid') return site;
  if (parent.props.columns !== Math.min(MOST_COLUMNS, plan.items.length)) return site;
  const columns = Math.max(1, Math.min(MOST_COLUMNS, count));
  return updateSectionTree(site, plan.section.id, (root) => {
    const swap = (n: SiteNode): SiteNode =>
      n.id === parent.id
        ? { ...n, props: { ...n.props, columns } }
        : n.children
          ? { ...n, children: n.children.map(swap) }
          : n;
    return swap(root);
  });
}

// The section's own look a rebuild keeps (as fill_section's: its background, colours, border, reveal and room).
const LOOK = [
  'background',
  'color',
  'border',
  'reveal',
  'anim',
  'hover',
  'spacing',
  'tall',
  'width',
] as const;

/** A spotlight layout built again from its content with its shown items as `items` (what Swap Layout keeps stays
 *  kept), its look kept. The item at `mark` takes the id `id`, so a caller can select it. */
function rebuildSection(
  site: Site,
  plan: Plan,
  items: ItemContent[],
  mark: number | null,
  id: string | null,
): Site {
  const v = plan.section.variant ? sectionVariant(plan.section.variant) : undefined;
  if (!v) return site;
  return updateSectionTree(site, plan.section.id, (root) => {
    const own = extractContent(root);
    const shown = plan.items.length;
    const kept = (own.items ?? []).slice(shown);
    const content: SectionContent = { ...own, items: [...items, ...kept] };
    const built = v.build(fillFromSample(v.kind, content));
    const next = keepLeftovers(built, content, extractContent(built));
    const look = Object.fromEntries(
      LOOK.filter((k) => root.props[k] !== undefined).map((k) => [k, root.props[k]]),
    );
    let out: SiteNode = { ...next, id: root.id, props: { ...next.props, ...look } };
    if (mark !== null && id) {
      const target = groupItems(out)[mark];
      if (target) {
        const rename = (n: SiteNode): SiteNode =>
          n.id === target.id
            ? { ...n, id }
            : n.children
              ? { ...n, children: n.children.map(rename) }
              : n;
        out = rename(out);
      }
    }
    return out;
  });
}

const itemContents = (plan: Plan): ItemContent[] =>
  (extractContent(plan.root).items ?? []).slice(0, plan.items.length);

function insertAt(site: Site, plan: Plan, at: number, made: SiteNode): Site {
  const { items, shape } = plan;
  const before = at < items.length ? items[at]! : null;
  const anchor = before ?? items[items.length - 1]!;
  const ruled = shape.ruled && !!parentOf(plan.root, anchor.id);
  const rule = (): SiteNode => {
    const parent = parentOf(plan.root, anchor.id);
    const existing = parent?.children?.find((c) => c.type === 'divider');
    return existing ? cloneTree(existing) : { id: siteNodeId(), type: 'divider', props: {} };
  };
  return inParentOf(site, plan.section.id, anchor.id, (kids) => {
    const i = kids.findIndex((c) => c.id === anchor.id);
    if (before) kids.splice(i, 0, ...(ruled ? [made, rule()] : [made]));
    else kids.splice(i + 1, 0, ...(ruled ? [rule(), made] : [made]));
    return kids;
  });
}

/** A new item at place `at` (0 first; absent, the end), built like its sibling with the kind's placeholder words and
 *  `content` laid over them. `id` names it, so a caller can select it before the commit runs. */
export function addSectionItem(
  site: Site,
  sectionId: string,
  opts: {
    group?: ItemGroup;
    at?: number;
    content?: ItemContent;
    id?: string;
    /** For `points`, the item whose points they are. */
    scope?: string;
  } = {},
): ItemEdit {
  const group = opts.group ?? 'items';
  const plan = planOf(site, sectionId, group, opts.scope);
  if (!plan || plan.items.length >= plan.limits.max) return { site, id: null };
  const n = plan.items.length;
  const at = Math.max(0, Math.min(n, opts.at ?? n));
  const id = opts.id ?? siteNodeId();
  if (group === 'fields') {
    const template =
      plan.items.find((f) => (f.props.fieldKind ?? 'text') === 'text') ??
      templateFor(plan.items, at);
    if (countNodes(plan.root) + 1 > SITE_LIMITS.nodes) return { site, id: null };
    const made = { ...freshField(cloneTree(template), opts.content ?? {}), id };
    return { site: insertAt(site, plan, at, made), id };
  }
  if (isOwnGroup(group)) {
    const template = templateFor(plan.items, at);
    if (countNodes(plan.root) + 1 > SITE_LIMITS.nodes) return { site, id: null };
    const made = { ...freshOwn(cloneTree(template), group, opts.content ?? {}), id };
    return { site: insertAt(site, plan, at, made), id };
  }
  if (group === 'points') {
    const template = templateFor(plan.items, at);
    if (countNodes(plan.root) + countNodes(template) > SITE_LIMITS.nodes) return { site, id: null };
    const words = opts.content?.text ?? opts.content?.title ?? NEW_POINT;
    const made = { ...setPointWords(cloneTree(template), words), id };
    return { site: insertAt(site, plan, at, made), id };
  }
  const words: ItemContent = { ...placeholderItem(plan.section.kind), ...opts.content };
  if (plan.section.kind === 'logos' && !words.image) {
    const image = newLogoImage(plan.items);
    if (image) words.image = image;
  }
  if (plan.shape.spread) {
    const list = itemContents(plan);
    list.splice(at, 0, words);
    const next = rebuildSection(site, plan, list, at, id);
    return next === site ? { site, id: null } : { site: next, id };
  }
  const template = templateFor(plan.items, at);
  if (countNodes(plan.root) + countNodes(template) + 1 > SITE_LIMITS.nodes)
    return { site, id: null };
  const made = { ...fillItem(cloneTree(template), words, true), id };
  const added = insertAt(site, plan, at, made);
  return { site: followColumns(added, plan, plan.items[0]!.id, n + 1), id };
}

/** A copy of an item, after it. */
export function duplicateSectionItem(
  site: Site,
  sectionId: string,
  itemId: string,
  opts: { group?: ItemGroup; id?: string } = {},
): ItemEdit {
  const group = opts.group ?? groupOfItem(site, sectionId, itemId);
  const plan = group ? planOf(site, sectionId, group, itemId) : null;
  if (!plan || plan.items.length >= plan.limits.max) return { site, id: null };
  const k = plan.items.findIndex((it) => it.id === itemId);
  if (k < 0) return { site, id: null };
  const id = opts.id ?? siteNodeId();
  if (plan.shape.spread) {
    const list = itemContents(plan);
    list.splice(k + 1, 0, structuredClone(list[k]!));
    const next = rebuildSection(site, plan, list, k + 1, id);
    return next === site ? { site, id: null } : { site: next, id };
  }
  const source = plan.items[k]!;
  if (countNodes(plan.root) + countNodes(source) + 1 > SITE_LIMITS.nodes) return { site, id: null };
  const made = { ...cloneTree(source), id };
  const added = insertAt(site, plan, k + 1, made);
  return { site: followColumns(added, plan, plan.items[0]!.id, plan.items.length + 1), id };
}

/** An item taken away; never below the layout's fewest. */
export function removeSectionItem(site: Site, sectionId: string, itemId: string): Site {
  const group = groupOfItem(site, sectionId, itemId);
  const plan = group ? planOf(site, sectionId, group, itemId) : null;
  if (!plan || plan.items.length <= plan.limits.min) return site;
  const k = plan.items.findIndex((it) => it.id === itemId);
  if (k < 0) return site;
  if (plan.shape.spread) {
    const list = itemContents(plan);
    list.splice(k, 1);
    return rebuildSection(site, plan, list, null, null);
  }
  const n = plan.items.length;
  const removed = inParentOf(site, sectionId, itemId, (kids) => {
    const i = kids.findIndex((c) => c.id === itemId);
    if (plan.shape.ruled) {
      // The rule between it and the next goes with it; the last item takes the rule before it.
      const after = kids[i + 1];
      const before = kids[i - 1];
      if (k < n - 1 && after?.type === 'divider') kids.splice(i, 2);
      else if (before?.type === 'divider' && k > 0) kids.splice(i - 1, 2);
      else kids.splice(i, 1);
    } else kids.splice(i, 1);
    return kids;
  });
  const anchor = plan.items.find((it) => it.id !== itemId)!;
  return followColumns(removed, plan, anchor.id, n - 1);
}

/** An item moved to place `to` (0 first) among its group's. */
export function moveSectionItem(site: Site, sectionId: string, itemId: string, to: number): Site {
  const group = groupOfItem(site, sectionId, itemId);
  const plan = group ? planOf(site, sectionId, group, itemId) : null;
  if (!plan) return site;
  const from = plan.items.findIndex((it) => it.id === itemId);
  const target = Math.max(0, Math.min(plan.items.length - 1, to));
  if (from < 0 || from === target) return site;
  if (plan.shape.spread) {
    const list = itemContents(plan);
    const [moved] = list.splice(from, 1);
    list.splice(target, 0, moved!);
    return rebuildSection(site, plan, list, target, itemId);
  }
  const order = [...plan.items];
  const [moved] = order.splice(from, 1);
  order.splice(target, 0, moved!);
  // Each item takes the next one's place in the tree (its own parent's slot), so rules and other parts stay put.
  const slotOf = new Map(plan.items.map((it, i) => [it.id, order[i]!]));
  return updateSectionTree(site, sectionId, (root) => {
    const swap = (n: SiteNode): SiteNode => {
      const into = slotOf.get(n.id);
      if (into) return into;
      if (!n.children) return n;
      const children = n.children.map(swap);
      return children.some((c, i) => c !== n.children![i]) ? { ...n, children } : n;
    };
    return swap(root);
  });
}

/** Which group an item is in, or null when it is in none. */
export function groupOfItem(site: Site, sectionId: string, itemId: string): ItemGroup | null {
  const section = site.sections.find((s) => s.id === sectionId);
  if (!section) return null;
  const root = sectionRoot(site, section);
  for (const group of ITEM_GROUPS)
    if (groupItems(root, group).some((it) => it.id === itemId)) return group;
  const hit = itemOfNode(root, itemId, { nested: true });
  return hit?.group === 'points' && hit.id === itemId ? 'points' : null;
}
