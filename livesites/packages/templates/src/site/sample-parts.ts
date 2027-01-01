// What a section still holds that nobody wrote (docs/specs/024-agents/site-for-agents.md "Sample text"): each part
// compared with the sample its own kind would have given it (section-samples.ts), the words a new item, paragraph or
// button starts with (section-item-fill.ts), and the built-in picture its own layout draws where it is given none.
// Read from those sources, never from a second list, so a changed sample needs nothing here. Real words can be the
// same as a sample's, so a caller warns and never blocks. Pure.
import {
  CONCEPT_GRAPHICS,
  autoLink,
  hiddenEverywhere,
  isContactForm,
  walkNodes,
  type SectionKind,
  type SiteNode,
  type SiteSection,
} from '@livesites/design/site';
import { NEW_PART } from './new-parts';
import { SLOTS } from './section-kit';
import { extractContent, type ItemContent } from './section-content';
import { backdropHost, contentWithBackdrop } from './section-backdrop';
import { columnLines, isPlaceholderLink } from './footer-links';
import { NEW_BUTTON, NEW_FIELD, NEW_PARAGRAPH, placeholderItem } from './section-item-fill';
import { NEW_EYEBROW } from './section-eyebrow';
import { NEW_LINK, NEW_POINT } from './section-points';
import { sampleContent, sectionVariant } from './section-library';

/** The parts of a section a sample may still fill, in the words an agent's content uses. */
export type SamplePartName =
  | 'eyebrow'
  | 'heading'
  | 'body'
  | 'note'
  | 'brand'
  | 'image'
  | 'button'
  | 'field'
  | 'rows'
  | 'title'
  | 'subtitle'
  | 'text'
  | 'meta'
  | 'points';

export type SamplePart = {
  nodeId: string;
  part: SamplePartName;
  /** The item it is in, 1 first; none for the section's own. */
  item?: number;
  /** Its words; empty for a picture. */
  words: string;
  /** A plain label, sample only because of what is beside it: never the words a line quotes. */
  label?: true;
};

type Drawn = Pick<SiteSection, 'kind' | 'variant' | 'concept'>;

const clean = (s: string | undefined) => (s ?? '').trim();

// A part whose sample words are a plain label many real sites use ("Email", "Studio", "0:00"): it counts only beside
// other sample words of the same item.
const LABELS: Partial<Record<SectionKind, 'title' | 'meta'>> = {
  contact: 'title',
  footer: 'title',
  stats: 'title',
  video: 'meta',
};

type Samples = {
  own: Partial<Record<string, ReadonlySet<string>>>;
  buttons: ReadonlySet<string>;
  items: Record<'title' | 'subtitle' | 'text' | 'meta' | 'points' | 'button', ReadonlySet<string>>;
  /** Each field's placeholder, by its label. */
  fields: ReadonlyMap<string, string>;
  alts: ReadonlySet<string>;
  art: string | undefined;
  itemPictures: readonly ItemContent['image'][];
};

const SAMPLES = new Map<SectionKind, Samples>();

function samplesOf(kind: SectionKind): Samples {
  const known = SAMPLES.get(kind);
  if (known) return known;
  const s = sampleContent(kind);
  const items = s.items ?? [];
  const all = [...items, placeholderItem(kind)];
  const set = (...words: (string | undefined)[]) => new Set(words.map(clean).filter(Boolean));
  const made: Samples = {
    own: {
      [SLOTS.eyebrow]: set(s.eyebrow, NEW_EYEBROW),
      [SLOTS.heading]: set(s.heading),
      [SLOTS.body]: set(s.body, NEW_PARAGRAPH),
      [SLOTS.note]: set(s.note),
      [SLOTS.brand]: set(s.brand),
    },
    buttons: set(...(s.buttons ?? []).map((b) => b.text), NEW_BUTTON),
    items: {
      title: set(...all.map((i) => i.title)),
      subtitle: kind === 'features' ? set(NEW_PART.subtitle) : set(),
      text: set(...all.map((i) => i.text)),
      meta: set(...all.map((i) => i.meta), kind === 'features' ? NEW_PART.meta : undefined),
      // A footer column's lines are its text's (footer-links.ts).
      points: set(
        ...all.flatMap((i) => i.points ?? []),
        ...(kind === 'footer' ? items.flatMap((i) => columnLines(i).map((l) => l.text)) : []),
        NEW_POINT,
        NEW_LINK,
      ),
      button: set(...all.map((i) => i.button?.text), NEW_BUTTON),
    },
    fields: new Map((s.fields ?? []).map((f) => [clean(f.title), clean(f.text)])),
    alts: set(s.image?.alt, ...items.map((i) => i.image?.alt)),
    art: s.image?.art,
    itemPictures: items.map((i) => i.image),
  };
  SAMPLES.set(kind, made);
  return made;
}

// The built-in pictures a layout draws where it is given none, by which of its items have one of their own.
const FILLS = new Map<string, { own: string | undefined; items: (string | undefined)[] }>();
const FILLS_KEPT = 400;

function fillsOf(variantId: string | undefined, given: readonly boolean[]) {
  const v = sectionVariant(variantId);
  if (!v) return { own: undefined, items: [] };
  const key = `${v.id}|${given.map((g) => (g ? '1' : '0')).join('')}`;
  const known = FILLS.get(key);
  if (known) return known;
  const items = given.map((g) => ({ title: '-', ...(g ? { image: { src: '/given' } } : {}) }));
  const root = v.build({ ...(items.length ? { items } : {}) });
  const shown = contentWithBackdrop(root, v, extractContent(root));
  const made = {
    own: shown.image?.art,
    items: (shown.items ?? []).map((i) => (i.image?.src ? undefined : i.image?.art)),
  };
  if (FILLS.size >= FILLS_KEPT) FILLS.clear();
  FILLS.set(key, made);
  return made;
}

const chosen = (n: SiteNode) => !!(n.props.video || n.props.embed);

/** A section's nodes as the page draws them, each with its item's place (0 first): nothing hidden at every width, so
 *  nothing Swap Layout keeps. */
function shownNodes(
  root: SiteNode,
): { node: SiteNode; item: number | null; owner: SiteNode | null }[] {
  const out: { node: SiteNode; item: number | null; owner: SiteNode | null }[] = [];
  let items = 0;
  const walk = (n: SiteNode, item: number | null, owner: SiteNode | null) => {
    if (n !== root && hiddenEverywhere(n)) return;
    const own = n.name === SLOTS.item && item === null;
    const at = own ? items++ : item;
    const by = own ? n : owner;
    out.push({ node: n, item: at, owner: by });
    for (const c of n.children ?? []) walk(c, at, by);
  };
  walk(root, null, null);
  return out;
}

const sendsForm = (section: Drawn, root: SiteNode) =>
  isContactForm({}, { ...section, id: '', pageId: '', root });

/** Every part of the section still holding a sample's words or picture, in page order. */
export function sampleParts(section: Drawn, root: SiteNode): SamplePart[] {
  const { kind } = section;
  const s = samplesOf(kind);
  const nodes = shownNodes(root);
  const out: SamplePart[] = [];
  const pictures: { node: SiteNode; item: number | null }[] = [];
  const pictured: boolean[] = [];
  const submits = sendsForm(section, root);
  const add = (
    n: SiteNode,
    part: SamplePartName,
    item: number | null,
    words = clean(n.props.text),
  ) => out.push({ nodeId: n.id, part, words, ...(item === null ? {} : { item: item + 1 }) });
  for (const { node: n, item } of nodes) {
    const words = clean(n.props.text);
    if (item !== null) pictured[item] ??= false;
    switch (n.name) {
      case SLOTS.eyebrow:
      case SLOTS.heading:
      case SLOTS.body:
      case SLOTS.note:
      case SLOTS.brand:
        if (s.own[n.name]!.has(words)) add(n, n.name.toLowerCase() as SamplePartName, null);
        break;
      case SLOTS.button:
        // One that goes somewhere, or sends the form, is a person's or does its job.
        if (s.buttons.has(words) && !n.props.link && !submits) add(n, 'button', null);
        break;
      case SLOTS.field: {
        const hint = s.fields.get(words);
        if (words === NEW_FIELD || (hint && hint === clean(n.props.placeholder)))
          add(n, 'field', null);
        break;
      }
      case SLOTS.itemTitle:
        if (s.items.title.has(words)) add(n, 'title', item);
        break;
      case SLOTS.itemSubtitle:
        if (s.items.subtitle.has(words)) add(n, 'subtitle', item);
        break;
      case SLOTS.itemText:
        if (s.items.text.has(words)) add(n, 'text', item);
        break;
      case SLOTS.itemMeta:
        if (s.items.meta.has(words)) add(n, 'meta', item);
        break;
      case SLOTS.itemPoint:
        if (s.items.points.has(words) && (!n.props.link || isPlaceholderLink(n.props.link)))
          add(n, 'points', item);
        break;
      case SLOTS.itemButton:
        if (s.items.button.has(words) && !n.props.link) add(n, 'button', item);
        break;
      case SLOTS.image:
      case SLOTS.itemImage:
        pictures.push({ node: n, item });
        if (item !== null) pictured[item] = !!n.props.src || chosen(n);
        break;
    }
  }
  const fills = pictures.length ? fillsOf(section.variant, pictured) : null;
  for (const { node: n, item } of pictures) {
    const p = n.props;
    const sample = item === null ? undefined : s.itemPictures[item];
    const builtIn = item === null ? [s.art, fills?.own] : [sample?.art, fills?.items[item]];
    const left = chosen(n)
      ? false
      : p.src
        ? // The person's picture under the sample's description.
          s.alts.has(clean(p.alt))
        : p.mark
          ? p.mark === sample?.mark
          : !!p.media || (!!p.art && builtIn.includes(p.art));
    if (left) add(n, 'image', item, p.src ? clean(p.alt) : '');
  }
  const variant = sectionVariant(section.variant);
  const behind = variant?.backdrop ? backdropHost(root) : null;
  if (behind && !behind.props.bgSrc && !behind.props.bgVideo) {
    const art = behind.props.bgArt;
    if (art && (art === s.art || art === fillsOf(section.variant, pictured).own))
      add(behind, 'image', null, '');
  }
  if (kind === 'concept' && conceptIsSample(section)) add(root, 'rows', null, '');
  return withoutLoneLabels(kind, out);
}

// One field alone ("Email") is any form's; two or more with the sample's own hints are the sample form.
const FIELDS_ALIKE = 2;

function withoutLoneLabels(kind: SectionKind, found: SamplePart[]): SamplePart[] {
  const fields = found.filter((p) => p.part === 'field' && p.words !== NEW_FIELD).length;
  const parts =
    fields >= FIELDS_ALIKE
      ? found
      : found.filter((p) => p.part !== 'field' || p.words === NEW_FIELD);
  const label = LABELS[kind];
  if (!label) return parts;
  return parts
    .filter(
      (p) => p.part !== label || parts.some((o) => o !== p && o.item === p.item && o.words !== ''),
    )
    .map((p) => (p.part === label ? { ...p, label: true } : p));
}

/** Whether a Concept Graphic still draws a graphic's own rows. */
function conceptIsSample({ concept }: Drawn): boolean {
  if (!concept) return true;
  if (!concept.rows.length) return false;
  return CONCEPT_GRAPHICS.some((g) =>
    concept.rows.every((r) =>
      g.sample.rows.some((x) => x.label === r.label && (x.note ?? '') === (r.note ?? '')),
    ),
  );
}

/** The section's buttons that do nothing when pressed: no link, not a form's own, and not one that opens a film or an
 *  embed beside it. */
export function deadButtons(section: Drawn, root: SiteNode): SiteNode[] {
  const submits = sendsForm(section, root);
  return shownNodes(root).flatMap(({ node: n, owner }) => {
    const button =
      n.type === 'button' ||
      (n.type === 'link' && (n.name === SLOTS.button || n.name === SLOTS.itemButton));
    if (!button || !clean(n.props.text) || n.props.link) return [];
    if (n.type === 'button' ? submits : autoLink(n.props.text)) return [];
    if (owner && [...walkNodes(owner)].some((x) => x.props.media)) return [];
    return [n];
  });
}

const WORDS_MAX = 48;
const brief = (s: string) => {
  const one = s.split('\n')[0]!.trim();
  return JSON.stringify(one.length > WORDS_MAX ? `${one.slice(0, WORDS_MAX - 1).trimEnd()}…` : one);
};

// An item's parts in one order, whatever order its layout draws them in, so like items read as one.
const ITEM_ORDER: readonly SamplePartName[] = [
  'title',
  'subtitle',
  'text',
  'meta',
  'points',
  'button',
  'image',
];

const PART_WORDS: Partial<Record<SamplePartName, string>> = { image: 'picture', rows: 'rows' };
const nameOf = (p: SamplePartName) => PART_WORDS[p] ?? p;

/** Places in words: "1", "1 to 4", "1 and 3". */
function places(at: readonly number[]): string {
  const run = at.length > 2 && at.every((n, i) => i === 0 || n === at[i - 1]! + 1);
  if (run) return `${at[0]} to ${at.at(-1)}`;
  return at.length === 1 ? `${at[0]}` : `${at.slice(0, -1).join(', ')} and ${at.at(-1)}`;
}

/** The parts briefly, for one line: the section's own each with its words, then its items by which of their parts are
 *  sample, with the first one's words. `quote: false` leaves the words out. */
export function samplePartsText(
  parts: readonly SamplePart[],
  opts: { quote?: boolean } = {},
): string {
  const quote = (words: string) => (words && opts.quote !== false ? ` ${brief(words)}` : '');
  const own = new Map<SamplePartName, SamplePart[]>();
  const items = new Map<number, SamplePart[]>();
  for (const p of parts) {
    if (p.item === undefined) own.set(p.part, [...(own.get(p.part) ?? []), p]);
    else items.set(p.item, [...(items.get(p.item) ?? []), p]);
  }
  const out = [...own].map(([part, list]) =>
    list.length === 1
      ? `${nameOf(part)}${quote(list[0]!.words)}`
      : `${list.length} ${part === 'body' ? 'paragraphs' : `${nameOf(part)}s`}${
          opts.quote === false ? '' : ` ${list.map((p) => brief(p.words)).join(', ')}`
        }`,
  );
  const alike = new Map<string, number[]>();
  for (const [at, list] of items) {
    const key = ITEM_ORDER.filter((k) => list.some((p) => p.part === k))
      .map(nameOf)
      .join(', ');
    alike.set(key, [...(alike.get(key) ?? []), at]);
  }
  for (const [key, at] of alike) {
    const first = items.get(at[0]!)!;
    const words = ITEM_ORDER.map((k) =>
      first.find((p) => p.part === k && p.words && !p.label),
    ).find(Boolean);
    out.push(
      `item${at.length === 1 ? '' : 's'} ${places(at)} (${key})${quote(words?.words ?? '')}`,
    );
  }
  return out.join('; ');
}
