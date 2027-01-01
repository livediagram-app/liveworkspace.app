// The parts of a site a rule may change for a while (docs/specs/040-publishing/timed-changes.md "The layer", "What a
// rule may change"; blueprint timed-changes.md "The layer"): what one is, what it holds now, which parts can be picked
// and why the rest can't, and a site with a list of changes laid over it. The site given is never changed and what
// was there is never written back: taking a change down is building without it. Pure.
import { isConnected } from './connected';
import { updateNode } from './edit';
import { isMedia } from './render-media';
import { safeSrc } from './render-html';
import { resolveProps } from './breakpoints';
import { linkHref, type SiteNotice } from './notice';
import { sectionHidden, setSectionShown } from './section-shown';
import { findNode, nodePath, sectionRoot, walkNodes } from './tree';
import {
  SITE_LIMITS,
  isChromeSlot,
  type NodeProps,
  type OverrideBreakpoint,
  type Site,
  type SiteLink,
  type SiteNode,
  type SiteSection,
} from './types';

export const PART_FIELDS = ['text', 'picture', 'link', 'shown'] as const;
export type PartField = (typeof PART_FIELDS)[number];
/** One part: a field of a node, or (`shown`) whether a whole section is. */
export type PartTarget = { sectionId: string; nodeId: string; field: PartField };
export type PartPicture = { src: string; alt: string };
export type PartShown = { show: boolean; except?: OverrideBreakpoint[] };
/** What a part holds: words, a picture, a link (null for none) or whether it shows. */
export type PartValue = string | PartPicture | SiteLink | PartShown | null;

/** One thing a rule has up: a part of a page, or a notice across every page. */
export type TimedPart =
  | {
      kind: 'part';
      target: PartTarget;
      now: PartValue;
      /** What was there, to show and compare. Never written anywhere. */
      was?: PartValue;
      /** The part by the name it was picked with. */
      name?: string;
    }
  | { kind: 'notice'; notice: SiteNotice };

export const NOTICE_KEY = 'notice';
/** What two changes share when they cover the same thing. */
export const partKey = (part: TimedPart): string =>
  part.kind === 'notice' ? NOTICE_KEY : targetKey(part.target);
export const targetKey = (t: PartTarget): string => `${t.sectionId}/${t.nodeId}/${t.field}`;

const sectionOf = (site: Site, id: string): SiteSection | undefined =>
  site.sections.find((s) => s.id === id);

function nodeOf(site: Site, target: PartTarget): SiteNode | undefined {
  const section = sectionOf(site, target.sectionId);
  return section && findNode(sectionRoot(site, section), target.nodeId);
}

const WORDED: ReadonlySet<string> = new Set(['text', 'button', 'link']);
const fits = (node: SiteNode, field: PartField): boolean => {
  if (field === 'text') return WORDED.has(node.type);
  if (field === 'link') return node.type === 'button' || node.type === 'link';
  if (field === 'picture') return node.type === 'image' && !isMedia(node.props);
  return false;
};

/** What a part holds in `site`; undefined when the site has no such part. */
export function readPart(site: Site, target: PartTarget): PartValue | undefined {
  if (target.field === 'shown') {
    const section = sectionOf(site, target.sectionId);
    return section ? { show: !sectionHidden(site, section) } : undefined;
  }
  const node = nodeOf(site, target);
  if (!node || !fits(node, target.field)) return undefined;
  const p = node.props;
  if (target.field === 'text') return p.text ?? '';
  if (target.field === 'link') return p.link ?? null;
  return { src: p.src ?? '', alt: p.alt ?? '' };
}

/** The words of a part as they are on `site`; none for one with no words, or gone. */
export function readWords(site: Site, at: Pick<PartTarget, 'sectionId' | 'nodeId'>): string {
  const held = readPart(site, { sectionId: at.sectionId, nodeId: at.nodeId, field: 'text' });
  return typeof held === 'string' ? held : '';
}

export const sameValue = (a: PartValue | undefined, b: PartValue | undefined): boolean =>
  JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

const OF_FIELD: Readonly<Record<'text' | 'picture' | 'link', readonly (keyof NodeProps)[]>> = {
  text: ['text'],
  link: ['link'],
  picture: ['src', 'alt', 'originalSrc'],
};

// The node with the field as `patch` says at every size: what a smaller size said of it goes.
function withField(node: SiteNode, field: 'text' | 'picture' | 'link', patch: NodeProps): SiteNode {
  const drop = (props: NodeProps): NodeProps => {
    const out = { ...props };
    for (const key of OF_FIELD[field]) delete out[key];
    return out;
  };
  const next: SiteNode = { ...node, props: { ...drop(node.props), ...patch } };
  if (node.overrides)
    next.overrides = Object.fromEntries(
      Object.entries(node.overrides).map(([bp, props]) => [bp, drop(props)]),
    );
  return next;
}

/** Whether a change can be laid over `site`: its part is there, and its value is one a page may carry. */
export function partFits(site: Site, part: TimedPart): boolean {
  if (part.kind === 'notice') return part.notice.words.trim() !== '';
  const { target, now } = part;
  if (readPart(site, target) === undefined) return false;
  if (target.field === 'text') return typeof now === 'string';
  if (target.field === 'link') return now === null || (isLink(now) && linkHref(site, now) !== null);
  if (target.field === 'picture') return isPicture(now) && safeSrc(now.src) !== null;
  return isShown(now);
}

export const isPicture = (v: PartValue | undefined): v is PartPicture =>
  typeof v === 'object' && v !== null && 'src' in v;
export const isLink = (v: PartValue | undefined): v is SiteLink =>
  typeof v === 'object' && v !== null && 'kind' in v;
export const isShown = (v: PartValue | undefined): v is PartShown =>
  typeof v === 'object' && v !== null && 'show' in v;

/** `site` with `parts` laid over it in the order given, so the last on one part shows; the notice that shows; and
 *  which of them have nothing to change any more. The same site when none applies. */
export function layParts(
  site: Site,
  parts: readonly TimedPart[],
): { site: Site; notice: SiteNotice | null; gone: TimedPart[] } {
  let next = site;
  let notice: SiteNotice | null = null;
  const gone: TimedPart[] = [];
  for (const part of parts) {
    if (!partFits(next, part)) {
      gone.push(part);
      continue;
    }
    if (part.kind === 'notice') {
      notice = part.notice;
      continue;
    }
    const { sectionId, nodeId, field } = part.target;
    const { now } = part;
    if (field === 'shown') {
      const shown = now as PartShown;
      next = setSectionShown(next, sectionId, shown.show, shown.show ? (shown.except ?? []) : []);
      continue;
    }
    const patch: NodeProps =
      field === 'text'
        ? { text: (now as string).slice(0, SITE_LIMITS.textLength) }
        : field === 'link'
          ? now
            ? { link: now as SiteLink }
            : {}
          : { src: (now as PartPicture).src, alt: (now as PartPicture).alt };
    next = updateNode(next, sectionId, nodeId, (n) => withField(n, field, patch));
  }
  return { site: next, notice, gone };
}

// ---- Picking ---------------------------------------------------------------------------------------------------------

const TYPE_WORDS: Partial<Record<SiteNode['type'], string>> = {
  text: 'Words',
  button: 'Button',
  link: 'Link',
  image: 'Picture',
};
const HEADINGS: ReadonlySet<string> = new Set(['display', 'h1', 'h2', 'h3']);
const SAID_MAX = 60;
const short = (text: string): string => {
  const one = text.replace(/\s+/g, ' ').trim();
  return one.length > SAID_MAX ? `${one.slice(0, SAID_MAX - 1).trimEnd()}…` : one;
};

/** "Button · See the Menu": a part as the picker, a card and a rule name it. */
export function partName(node: SiteNode): string {
  const kind =
    node.type === 'text' && HEADINGS.has(node.props.textStyle ?? '')
      ? 'Heading'
      : (TYPE_WORDS[node.type] ?? 'Part');
  const said = short(node.type === 'image' ? (node.props.alt ?? '') : (node.props.text ?? ''));
  return said ? `${kind} · ${said}` : kind;
}

export type PickedPart = {
  sectionId: string;
  nodeId: string;
  pageId: string;
  name: string;
  /** What a rule may change of it. */
  fields: readonly Exclude<PartField, 'shown'>[];
};
export type PartPick = { ok: true; part: PickedPart } | { ok: false; why: string };

const no = (why: string): PartPick => ({ ok: false, why });

/** What a press at a node would pick, or why it can't be. `nodeId` null: the section's own space. */
export function pickPart(site: Site, sectionId: string, nodeId: string | null): PartPick {
  const section = sectionOf(site, sectionId);
  if (!section) return no('That part is gone.');
  const root = sectionRoot(site, section);
  if (sectionHidden(site, section)) return no('This section is hidden. Show it first.');
  const path = nodeId ? nodePath(root, nodeId) : [];
  const node = path.at(-1);
  if (isConnected(section) && (!node || node === root))
    return no(`This comes from ${section.source.name || 'another app'}. Change it there.`);
  if (path.some((n) => n.props.hidden === true && resolveProps(n, 'phone').hidden === true))
    return no('This part is hidden. Show it first.');
  if (node?.type === 'field') return no('A form’s fields can’t be changed by a rule.');
  if (node?.type === 'nav') return no('The menu follows your pages. Rename the page instead.');
  const fields = node ? (['text', 'picture', 'link'] as const).filter((f) => fits(node, f)) : [];
  if (!node || fields.length === 0) return no('Press the words, a picture or a button.');
  return {
    ok: true,
    part: { sectionId, nodeId: node.id, pageId: section.pageId, name: partName(node), fields },
  };
}

/** Every part that can be picked on a page, in the order it is drawn (its header's and footer's too). */
export function pickableParts(site: Site, pageId: string): PickedPart[] {
  const out: PickedPart[] = [];
  const sections = site.sections.filter((s) => s.pageId === pageId || isChromeSlot(s.pageId));
  for (const section of sections)
    for (const node of walkNodes(sectionRoot(site, section))) {
      const at = pickPart(site, section.id, node.id);
      if (at.ok) out.push(at.part);
    }
  return out;
}

const DAY = String.raw`\b(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:days?)?\b`;
const DAY_WORD = new RegExp(DAY, 'i');
// Two days joined, so "delivered every Monday" and a sentence with an "and" in it are not hours.
const DAY_RANGE = new RegExp(String.raw`${DAY}\s*(?:to\b|until\b|and\b|&|-|–)\s*${DAY}`, 'i');
const CLOCK_WORD = /\b\d{1,2}([:.]\d{2})?\s?(am|pm)\b|\b\d{1,2}[:.]\d{2}\b/i;
const HOURS_WORD = /\b(open(ing)?|closed|hours|daily|noon|midnight|late)\b/i;

/** The words on the site that read most like opening hours, or null: the first that joins two days ("Tuesday to
 *  Sunday"), else the first with two of a day, a time and a word for hours ("Open 9am to 5pm"). */
export function hoursPart(site: Site): (PickedPart & { text: string }) | null {
  const seen = new Set<string>();
  let other: (PickedPart & { text: string }) | null = null;
  for (const page of site.pages)
    for (const part of pickableParts(site, page.id)) {
      if (!part.fields.includes('text') || part.fields.includes('link') || seen.has(part.nodeId))
        continue;
      seen.add(part.nodeId);
      const text = readWords(site, part);
      if (text.length > 160) continue;
      if (DAY_RANGE.test(text)) return { ...part, text };
      if ([DAY_WORD, CLOCK_WORD, HOURS_WORD].filter((r) => r.test(text)).length >= 2)
        other ??= { ...part, text };
    }
  return other;
}
