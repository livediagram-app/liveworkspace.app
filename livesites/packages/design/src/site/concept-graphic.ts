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
import { svgDataUrl } from '@liveworkspace/page-designs';
import type { DarkRule } from './dark-scope';
import type { SiteSection, ThemePalette } from './types';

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

/** The rows a graphic draws: at most its kind's maximum, the rest kept for a swap back. */
export function drawnRows(g: ConceptGraphic, concept: SiteConcept): ConceptRow[] {
  return concept.rows.slice(0, CONCEPT_ROWS[g.shape].max);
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
};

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

/** The section's picture, after its tree: the graphic in the light palette and, where the dark one applies, a second
 *  in it, which the dark scope shows instead (conceptCss). A class per graphic gives it its width; no style
 *  attribute (the published page's policy allows none). */
export function conceptHtml(
  section: Pick<SiteSection, 'variant' | 'concept'>,
  palettes: {
    light: ConceptDraw['palette'];
    dark: ConceptDraw['palette'] | null;
  },
): string {
  const g = conceptGraphicOf(section.variant);
  const concept = section.concept ?? g.sample;
  const size = ` width="${g.width}" height="${g.height}"`;
  const cls = `ls-gx ${graphicClass(g)}`;
  if (!drawer)
    return `<figure class="${cls} ls-gx-wait" aria-hidden="true"><span class="ls-gx-room"></span></figure>`;
  const img = (palette: ConceptDraw['palette'], extra: string) =>
    `<img src="${esc(svgDataUrl(drawer!({ graphic: g, concept, palette })))}"${size}${extra} decoding="async">`;
  const light = img(palettes.light, ` alt="${esc(conceptAlt(g, concept))}" class="ls-gx-l"`);
  const dark = palettes.dark
    ? img(palettes.dark, ' alt="" aria-hidden="true" class="ls-gx-d"')
    : '';
  return `<figure class="${cls}">${light}${dark}</figure>`;
}

/** The rules a page with a Concept Graphic carries: the picture centred under the intro at its own width (a strip at
 *  the column's), never wider than the column; the dark picture shown in the light one's place under the dark scope. */
export function conceptCss(root: string, dark: DarkRule | null): string {
  const rules = [
    `${root} .ls-gx{margin:0 auto;width:100%;display:flex;justify-content:center}`,
    `${root} .ls-gx img{display:block;width:100%;height:auto}`,
    `${root} .ls-gx .ls-gx-d{display:none}`,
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
    rules.push(dark('display:none', '.ls-gx .ls-gx-l'));
    rules.push(dark('display:block', '.ls-gx .ls-gx-d'));
  }
  return rules.join('\n');
}
