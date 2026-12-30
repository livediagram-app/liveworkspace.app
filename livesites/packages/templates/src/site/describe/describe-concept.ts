// A Concept Graphic in a reply from AI (docs/specs/030-site/site-ai.md "Describe a New One's section", "Build with AI's
// page"): the graphics the model is told of, the rows it may answer with, and how they are read: as the stored rows
// are (parseConcept: every label and note capped), only rows with a label, bounded by the graphic.
import {
  CONCEPT_GRAPHICS,
  conceptGraphicCentre,
  conceptGraphicNotes,
  conceptGraphicOf,
  conceptRowBounds,
  parseConcept,
  type SiteConcept,
} from '@livesites/design/site';
import { CONCEPT_LIBRARY_KIND } from '../section-library';

/** The graphics as the model reads them: each id and name, its rows' bounds, and what else it draws. */
export function conceptLibraryLine(): string {
  const graphics = CONCEPT_GRAPHICS.map((g) => {
    const { min, max } = conceptRowBounds(g);
    const extra = [
      conceptGraphicNotes(g) ? 'a note each' : '',
      conceptGraphicCentre(g) ? 'a centre label' : '',
    ].filter(Boolean);
    return `${g.id} "${g.name}" (${min} to ${max} rows${extra.length ? `, ${extra.join(', ')}` : ''})`;
  });
  return `- ${CONCEPT_LIBRARY_KIND.kind} (${CONCEPT_LIBRARY_KIND.label}): ${graphics.join(', ')}`;
}

/** The rows' shape in a reply's content. */
export const CONCEPT_SHAPE = `"concept"?: { "rows": [{ "label": string, "note"?: string }], "label"?: string }`;

/** How the model writes a graphic's rows. */
export const CONCEPT_RULES =
  'concept is a Concept Graphic’s rows, only on a concept.* variant: the steps, stages, layers or milestones it draws, in order, each label one to four words; a note only where the graphic draws one (a layer’s side note, a funnel tier’s figure, a stage’s note, a milestone’s when); label the centre of a cycle or a hub in one or two words. Within the graphic’s rows.';

/** A reply's rows, read as stored rows are, only those with a label; undefined for none. */
export function conceptOfReply(v: unknown): SiteConcept | undefined {
  const read = parseConcept(v);
  if (!read) return undefined;
  const rows = read.rows.filter((r) => r.label);
  return rows.length ? { ...read, rows } : undefined;
}

/** Rows bounded by the graphic `variant` draws: its first `max`; undefined when there are fewer than its `min`. */
export function conceptForGraphic(
  variant: string,
  concept: SiteConcept | undefined,
): SiteConcept | undefined {
  const { min, max } = conceptRowBounds(conceptGraphicOf(variant));
  if (!concept || concept.rows.length < min) return undefined;
  return { ...concept, rows: concept.rows.slice(0, max) };
}
