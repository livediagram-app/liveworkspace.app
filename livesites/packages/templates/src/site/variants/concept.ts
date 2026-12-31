// Concept Graphic sections (docs/specs/030-site/section-library.md "Concept graphics"): one variant per graphic, in
// the Concepts gallery's order. Each lays out the section's words centred at the wide width; the graphic itself is
// drawn after them by the renderer from the section's rows (concept-graphic.ts), so Swap Layout changes the graphic
// and keeps the rows.
import { CONCEPT_GRAPHICS } from '@livesites/design/site';
import { buttons, button, intro, section } from '../section-kit';
import type { SectionVariant } from '../section-variant';

const BLURB: Record<string, string> = {
  'concept.layer-stack': 'Stacked layers, each with a side note.',
  'concept.pyramid': 'Tiers in a triangle, the most important on top.',
  'concept.onion': 'Rings from a core outward.',
  'concept.funnel': 'Narrowing bands, each with its number.',
  'concept.chevrons': 'Stages in a row, each pointing into the next.',
  'concept.timeline': 'Milestones along one line, each with its when.',
  'concept.cycle': 'Steps round a loop, a word in the middle.',
  'concept.hub': 'Everything round one centre, joined to it.',
};

const GOOD_FOR: Record<string, string> = {
  'concept.layer-stack': 'What sits on what, with a note on each layer.',
  'concept.pyramid': 'Levels of importance, or needs that build up.',
  'concept.onion': 'A core with things around it, from inside out.',
  'concept.funnel': 'Numbers that narrow at each stage.',
  'concept.chevrons': 'Stages of a process, left to right.',
  'concept.timeline': 'Milestones with their dates.',
  'concept.cycle': 'Steps that repeat.',
  'concept.hub': 'Parts that all join one centre.',
};

export const CONCEPT_VARIANTS: readonly SectionVariant[] = CONCEPT_GRAPHICS.map((g) => ({
  id: g.id,
  kind: 'concept',
  label: g.name,
  blurb: BLURB[g.id] ?? g.name,
  goodFor: GOOD_FOR[g.id] ?? '',
  build: (c) =>
    section({ gap: '3xl', width: 'wide', align: 'center' }, [
      intro(c, { align: 'center', measure: 24 }),
      buttons([button(c.buttons?.[0], 'secondary')], { justify: 'center' }),
    ]),
}));
