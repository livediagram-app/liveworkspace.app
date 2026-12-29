// A Concept Graphic section (docs/specs/030-site/section-library.md "Concept graphics"): the canvas's concept
// graphics (a pyramid, a funnel, a timeline, a cycle ...) as a section of a page, drawn from the rows the section
// holds (`SiteSection.concept`). This module is light, so the site renderer stays out of the canvas's code: it knows
// the graphics, reads the rows and writes the section's picture, and the drawing itself is the canvas export's
// renderer, handed in by whoever renders (setConceptDrawer; ./concept-draw.ts is the drawer). Until a drawer is in,
// the picture's place is kept at its size, so nothing shifts when it draws.
import {
  CONCEPT_LABEL_MAX,
  CONCEPT_NOTE_MAX,
  CONCEPT_ROWS,
  type ConceptRow,
  type ConceptShape,
  type PyramidVariant,
} from '@liveworkspace/element-model/concept';
import type { DarkRule } from './dark-scope';
import type { Site, SiteSection, ThemePalette } from './types';

/** A Concept Graphic section's rows: what its graphic draws, kept across Swap Layout. */
export type SiteConcept = {
  rows: ConceptRow[];
  /** The centre's words: a Cycle's middle, a Hub's hub. */
  label?: string;
};

/** One graphic a Concept Graphic section can be: the canvas element it draws, and its size on a page in CSS px (its
 *  words read at body size when it is drawn this wide). */
export type ConceptGraphic = {
  id: string;
  name: string;
  shape: ConceptShape;
  variant?: PyramidVariant;
  width: number;
  height: number;
  /** A strip (Chevrons, the Timeline) takes the column's width. */
  strip?: true;
  /** Its sample rows: a business's words, not a tech stack. */
  sample: SiteConcept;
};

/** The graphics, in the Concepts gallery's order (CONCEPTS_GROUPS: Layers, Process, Relationships). */
export const CONCEPT_GRAPHICS: readonly ConceptGraphic[] = [
  {
    id: 'concept.layer-stack',
    name: 'Layer Stack',
    shape: 'layer-stack',
    width: 720,
    height: 440,
    sample: {
      rows: [
        { label: 'Your brand', note: 'Who you are' },
        { label: 'Your website', note: 'Where people find you' },
        { label: 'Your bookings', note: 'How they buy' },
        { label: 'Your support', note: 'Why they come back' },
      ],
    },
  },
  {
    id: 'concept.pyramid',
    name: 'Pyramid',
    shape: 'pyramid',
    width: 640,
    height: 480,
    sample: {
      rows: [
        { label: 'Purpose' },
        { label: 'Values' },
        { label: 'Goals' },
        { label: 'Everyday work' },
      ],
    },
  },
  {
    id: 'concept.onion',
    name: 'Onion',
    shape: 'onion',
    width: 560,
    height: 560,
    sample: {
      rows: [
        { label: 'You' },
        { label: 'Your team' },
        { label: 'Your clients' },
        { label: 'Community' },
      ],
    },
  },
  {
    id: 'concept.funnel',
    name: 'Funnel',
    shape: 'pyramid',
    variant: 'funnel',
    width: 680,
    height: 480,
    sample: {
      rows: [
        { label: 'Visitors', note: '12,400' },
        { label: 'Enquiries', note: '3,100' },
        { label: 'Bookings', note: '820' },
        { label: 'Regulars', note: '210' },
      ],
    },
  },
  {
    id: 'concept.chevrons',
    name: 'Chevrons',
    shape: 'chevrons',
    width: 1120,
    height: 220,
    strip: true,
    sample: {
      rows: [
        { label: 'Discover', note: 'A first chat' },
        { label: 'Design', note: 'Ideas to choose from' },
        { label: 'Build', note: 'Made to measure' },
        { label: 'Launch', note: 'And looked after' },
      ],
    },
  },
  {
    id: 'concept.timeline',
    name: 'Timeline',
    shape: 'timeline-rail',
    width: 1120,
    height: 320,
    strip: true,
    sample: {
      rows: [
        { label: 'First shop opens', note: '2009' },
        { label: 'Second site', note: '2014' },
        { label: 'Online orders', note: '2019' },
        { label: 'Our own roastery', note: '2025' },
      ],
    },
  },
  {
    id: 'concept.cycle',
    name: 'Cycle',
    shape: 'cycle',
    width: 520,
    height: 520,
    sample: {
      label: 'Every season',
      rows: [{ label: 'Plan' }, { label: 'Grow' }, { label: 'Harvest' }, { label: 'Rest' }],
    },
  },
  {
    id: 'concept.hub',
    name: 'Hub and Spoke',
    shape: 'hub',
    width: 600,
    height: 520,
    sample: {
      label: 'You',
      rows: ['Design', 'Build', 'Hosting', 'Support', 'Training', 'Advice'].map((label) => ({
        label,
      })),
    },
  },
];

const BY_ID = new Map(CONCEPT_GRAPHICS.map((g) => [g.id, g] as const));

/** The graphic a section's variant draws; the first (Layer Stack) for one this build does not know. */
export function conceptGraphicOf(variant: string | undefined): ConceptGraphic {
  return (variant && BY_ID.get(variant)) || CONCEPT_GRAPHICS[0]!;
}

/** Whether a graphic draws its rows' notes (a layer's side note, a funnel tier's value, a stage's note, a
 *  milestone's when), as conceptDrawsNotes says of the canvas element. */
export function conceptGraphicNotes(g: ConceptGraphic): boolean {
  return (
    g.shape === 'layer-stack' ||
    g.shape === 'chevrons' ||
    g.shape === 'timeline-rail' ||
    (g.shape === 'pyramid' && g.variant === 'funnel')
  );
}

/** Whether a graphic draws the centre's words (a Cycle's middle, a Hub's hub). */
export const conceptGraphicCentre = (g: ConceptGraphic): boolean =>
  g.shape === 'cycle' || g.shape === 'hub';

/** The fewest and most rows a graphic takes, as the canvas bounds its kind (a Pyramid 2 to 6). */
export function conceptRowBounds(g: ConceptGraphic): { min: number; max: number } {
  const { min, max } = CONCEPT_ROWS[g.shape];
  return { min, max };
}

/** The rows a graphic draws: at most its kind's maximum, the rest kept for a swap back. */
export function drawnRows(g: ConceptGraphic, concept: SiteConcept): ConceptRow[] {
  return concept.rows.slice(0, CONCEPT_ROWS[g.shape].max);
}

/** The rows a section draws: its component's for a component's use (a use's rows are the component's, as its tree
 *  is), else its own; undefined draws its graphic's sample. */
export function conceptOf(
  site: Pick<Site, 'components'>,
  section: Pick<SiteSection, 'componentId' | 'concept'>,
): SiteConcept | undefined {
  if (section.componentId) {
    const c = site.components?.find((x) => x.id === section.componentId);
    if (c?.concept) return c.concept;
  }
  return section.concept;
}

/** The longest heading a swap makes a Cycle's or Hub's centre: more would not sit in its middle. */
export const CONCEPT_CENTRE_FROM_HEADING_MAX = 24;

/** A section's rows after Swap Layout from the graphic `from` to `to` (section-library.md "Concept graphics"): the
 *  rows it showed (its old graphic's sample when it held none), and for a graphic that draws a centre, never an empty
 *  one: the centre it had, else its heading when that is short, else the new graphic's sample centre. */
export function conceptAfterSwap(
  from: string | undefined,
  to: string,
  concept: SiteConcept | undefined,
  heading?: string,
): SiteConcept {
  const shown = structuredClone(concept ?? conceptGraphicOf(from).sample);
  const next = conceptGraphicOf(to);
  if (!conceptGraphicCentre(next) || shown.label) return shown;
  const words = heading?.replace(/\s+/g, ' ').trim() ?? '';
  const label =
    words && words.length <= CONCEPT_CENTRE_FROM_HEADING_MAX ? words : next.sample.label;
  return label ? { ...shown, label } : shown;
}

const MAX_ROWS = 8;
const clip = (v: unknown, max: number) =>
  typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';

/** A stored section's rows, bounded as the canvas bounds them; undefined for none. */
export function parseConcept(v: unknown): SiteConcept | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const raw = v as { rows?: unknown; label?: unknown };
  const rows: ConceptRow[] = [];
  for (const r of Array.isArray(raw.rows) ? raw.rows.slice(0, MAX_ROWS) : []) {
    if (!r || typeof r !== 'object') continue;
    const label = clip((r as { label?: unknown }).label, CONCEPT_LABEL_MAX);
    const note = clip((r as { note?: unknown }).note, CONCEPT_NOTE_MAX);
    rows.push(note ? { label, note } : { label });
  }
  const label = clip(raw.label, CONCEPT_LABEL_MAX);
  return { rows, ...(label ? { label } : {}) };
}

/** What a drawer is given: the graphic, its rows, and the palette it is drawn in. */
export type ConceptDraw = {
  graphic: ConceptGraphic;
  concept: SiteConcept;
  palette: Pick<ThemePalette, 'accent' | 'background' | 'text'>;
  /** The size it is drawn at, in CSS px: its own on a wide page, its phone size on a phone (conceptPhoneSize). */
  size: { width: number; height: number };
};

/** A phone's column for a graphic, at Phone width (a 402 px phone less the page's gutters). */
export const CONCEPT_PHONE_WIDTH = 340;
/** A strip's width on a phone, swiped sideways: its words keep their size rather than shrinking to the column. */
export const CONCEPT_PHONE_STRIP_WIDTH = 760;

/** The size a graphic is drawn at for a phone: drawn again at the phone's column, its words at their own size, never
 *  shrunk with the picture; a strip at a width its stages fit, to swipe. */
export function conceptPhoneSize(g: ConceptGraphic): { width: number; height: number } {
  if (g.strip) return { width: CONCEPT_PHONE_STRIP_WIDTH, height: g.height };
  return {
    width: CONCEPT_PHONE_WIDTH,
    height: Math.round((g.height * CONCEPT_PHONE_WIDTH) / g.width),
  };
}

/** Draws a graphic as an SVG document at its size (./concept-draw.ts: the canvas export's renderer). */
export type ConceptDrawer = (draw: ConceptDraw) => string;

let drawer: ConceptDrawer | null = null;

/** Hands the renderer its drawer: the published build's at its start, the editor's once its code is in. */
export function setConceptDrawer(d: ConceptDrawer | null): void {
  drawer = d;
}

/** Whether a drawer is in (the editor redraws its Concept Graphic sections once one is). */
export const hasConceptDrawer = (): boolean => drawer !== null;

/** The alt text: the graphic's name, then its rows in order ("Pyramid: Purpose, Values, Goals"). */
export function conceptAlt(g: ConceptGraphic, concept: SiteConcept): string {
  const rows = drawnRows(g, concept)
    .map((r) => (conceptGraphicNotes(g) && r.note ? `${r.label} (${r.note})` : r.label))
    .filter(Boolean);
  const centre = conceptGraphicCentre(g) && concept.label ? ` around ${concept.label}` : '';
  return `${g.name}${centre}${rows.length ? `: ${rows.join(', ')}` : ''}`;
}

/** A graphic's own class: its width and the room it keeps. */
const graphicClass = (g: ConceptGraphic) => `ls-gx-${g.id.slice('concept.'.length)}`;

const esc = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** A drawing put inline: its root `<svg>` given the copy's class and, for the read copy, its name as an image; every
 *  other copy hidden from assistive tech. The drawing holds no ids and no style, so its copies sit on one page. */
function inlineSvg(svg: string, cls: string, alt: string | null): string {
  const a11y =
    alt === null ? ' aria-hidden="true" focusable="false"' : ` role="img" aria-label="${esc(alt)}"`;
  // Its words take the site's face from the stylesheet (conceptCss), so the drawing's own is left out.
  return svg
    .trim()
    .replace(/>\s+</g, '><')
    .replace(/ font-family="[^"]*"/g, '')
    .replace(/^<svg\b/, `<svg class="${cls}"${a11y}`);
}

/** The section's drawing, after its tree: the graphic in the light palette and, where the dark one applies, again in
 *  it, which the dark scope shows instead; each drawn at its own size (`ls-gx-w`) and at a phone's (`ls-gx-n`), which
 *  the Phone container query shows instead (conceptCss), a strip's in a row to swipe. Inline SVG, so its words take
 *  the site's own fonts from the stylesheet; a class per graphic gives it its width; no style attribute (the published
 *  page's policy allows none). `concept` is what it draws (conceptOf: a component's use draws the component's). */
export function conceptHtml(
  section: Pick<SiteSection, 'variant' | 'concept'>,
  palettes: {
    light: ConceptDraw['palette'];
    dark: ConceptDraw['palette'] | null;
  },
): string {
  const g = conceptGraphicOf(section.variant);
  const concept = section.concept ?? g.sample;
  const cls = `ls-gx ${graphicClass(g)}`;
  if (!drawer)
    return `<figure class="${cls} ls-gx-wait" aria-hidden="true"><span class="ls-gx-room"></span></figure>`;
  const draw = drawer;
  const wide = { width: g.width, height: g.height };
  const phone = conceptPhoneSize(g);
  const alt = conceptAlt(g, concept);
  // Only the light wide drawing is read; the others are the same words, drawn for another size or palette.
  const svg = (
    palette: ConceptDraw['palette'],
    size: ConceptDraw['size'],
    cls: string,
    read: boolean,
  ) => inlineSvg(draw({ graphic: g, concept, palette, size }), cls, read ? alt : null);
  const at = (palette: ConceptDraw['palette'], tone: string) => ({
    wide: svg(palette, wide, `${tone} ls-gx-w`, tone === 'ls-gx-l'),
    phone: svg(palette, phone, `${tone} ls-gx-n`, false),
  });
  const light = at(palettes.light, 'ls-gx-l');
  const dark = palettes.dark ? at(palettes.dark, 'ls-gx-d') : { wide: '', phone: '' };
  const phones = `${light.phone}${dark.phone}`;
  return `<figure class="${cls}">${light.wide}${dark.wide}${g.strip ? `<div class="ls-gx-swipe">${phones}</div>` : phones}</figure>`;
}

/** The rules a page with a Concept Graphic carries: the picture centred under the intro at its own width (a strip at
 *  the column's), never wider than the column; the dark picture shown in the light one's place under the dark scope. */
export function conceptCss(root: string, dark: DarkRule | null, phoneQuery: string): string {
  const g = `${root} .ls-gx`;
  const rules = [
    `${g}{margin:0 auto;width:100%;display:flex;flex-direction:column;align-items:center}`,
    `${g} svg{display:none;width:100%;height:auto}`,
    `${g} .ls-gx-l.ls-gx-w{display:block}`,
    // Its words in the site's body face (the drawing carries none of its own).
    `${g} text{font-family:var(--ls-body-font)}`,
    // A strip on a phone keeps its words' size and swipes sideways, snapped to its start.
    `${g} .ls-gx-swipe{width:100%;overflow-x:auto;overscroll-behavior-x:contain}`,
    `${g} .ls-gx-swipe svg{width:${CONCEPT_PHONE_STRIP_WIDTH}px;max-width:none}`,
    `${phoneQuery}{${g} .ls-gx-l.ls-gx-w{display:none}${g} .ls-gx-l.ls-gx-n{display:block}}`,
    // The room kept while the drawer loads: the graphic's own shape, so the page does not move when it draws.
    `${root} .ls-gx-room{display:block;width:100%}`,
    ...CONCEPT_GRAPHICS.flatMap((g) => {
      const at = `${root} .${graphicClass(g)}`;
      return [
        ...(g.strip ? [] : [`${at}{max-width:${g.width}px}`]),
        `${at} .ls-gx-room{aspect-ratio:${g.width}/${g.height}}`,
      ];
    }),
  ];
  if (dark) {
    rules.push(dark('display:none!important', '.ls-gx .ls-gx-l'));
    rules.push(dark('display:block', '.ls-gx .ls-gx-d.ls-gx-w'));
    rules.push(
      `${phoneQuery}{${dark('display:none', '.ls-gx .ls-gx-d.ls-gx-w')}${dark('display:block', '.ls-gx .ls-gx-d.ls-gx-n')}}`,
    );
  }
  return rules.join('\n');
}
