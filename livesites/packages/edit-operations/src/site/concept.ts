// A Concept Graphic's rows as an agent gives them (docs/specs/024-agents/site-for-agents.md "A Concept Graphic's
// rows"): `content.concept`, `{ rows?: [{ label, note? }], label? }`, read strictly, then bounded by the graphic the
// section draws. `rows` replaces the rows and `label` the centre (`""` clears it). On a component's use the rows are
// the component's, as the editor writes them (setSectionConcept).
import { CONCEPT_LABEL_MAX, CONCEPT_NOTE_MAX } from '@livesites/design';
import {
  conceptGraphicOf,
  conceptOf,
  conceptRowBounds,
  setSectionConcept,
  type Site,
  type SiteConcept,
  type SiteSection,
} from '@livesites/design/site';
import { SiteRefused } from './refused';

/** The rows and centre an agent gave, each checked; absent keeps what the section has. */
export type ConceptPatch = { rows?: SiteConcept['rows']; label?: string };

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);

const TAKES = 'content.concept is { rows: [{ label, note? }], label? }';

function text(v: unknown, field: string, max: number, required: boolean): string | undefined {
  if (v === undefined || v === null) {
    if (required) throw new SiteRefused('invalid_change', `${field} is words (a string).`);
    return undefined;
  }
  if (typeof v !== 'string')
    throw new SiteRefused('invalid_change', `${field} is words (a string).`);
  const t = v.replace(/\s+/g, ' ').trim();
  if (required && !t)
    throw new SiteRefused('invalid_change', `${field} is 1 to ${max} characters.`);
  if (t.length > max)
    throw new SiteRefused('too_long', `${field} is ${t.length} characters; it holds ${max}.`);
  return t;
}

/** `content.concept` read strictly; undefined when the content has none. */
export function conceptPatchOf(content: unknown): ConceptPatch | undefined {
  if (!isRecord(content) || content.concept === undefined) return undefined;
  const v = content.concept;
  if (!isRecord(v)) throw new SiteRefused('invalid_change', `${TAKES}.`);
  const unknown = Object.keys(v).filter((k) => k !== 'rows' && k !== 'label');
  if (unknown.length || (v.rows === undefined && v.label === undefined))
    throw new SiteRefused('invalid_change', `${TAKES}, not ${unknown.join(', ') || 'empty'}.`);
  const out: ConceptPatch = {};
  if (v.rows !== undefined) {
    if (!Array.isArray(v.rows))
      throw new SiteRefused('invalid_change', 'content.concept.rows is a list.');
    out.rows = v.rows.map((r: unknown, i) => {
      const at = `content.concept.rows[${i}]`;
      if (!isRecord(r)) throw new SiteRefused('invalid_change', `${at} is { label, note? }.`);
      const label = text(r.label, `${at}.label`, CONCEPT_LABEL_MAX, true)!;
      const note = text(r.note, `${at}.note`, CONCEPT_NOTE_MAX, false);
      return note ? { label, note } : { label };
    });
  }
  const label = text(v.label, 'content.concept.label', CONCEPT_LABEL_MAX, false);
  if (label !== undefined) out.label = label;
  return out;
}

/** The patch laid over `now` for the graphic `variant` draws, its rows within the graphic's bounds. */
function patched(variant: string | undefined, now: SiteConcept, patch: ConceptPatch): SiteConcept {
  const g = conceptGraphicOf(variant);
  const rows = patch.rows ?? now.rows;
  if (patch.rows) {
    const { min, max } = conceptRowBounds(g);
    if (rows.length < min || rows.length > max)
      throw new SiteRefused(
        'limit',
        `A ${g.name} draws ${min} to ${max} rows; content.concept.rows has ${rows.length}.`,
      );
  }
  const label = patch.label ?? now.label;
  return { rows, ...(label ? { label } : {}) };
}

/** A new section's rows: the patch over its graphic's sample. Refused on a section that is not a Concept Graphic. */
export function newConcept(
  kind: SiteSection['kind'],
  variant: string,
  patch: ConceptPatch | undefined,
): SiteConcept | undefined {
  if (!patch) return undefined;
  notConcept(kind);
  return patched(variant, structuredClone(conceptGraphicOf(variant).sample), patch);
}

/** The section's rows changed where they live (its component's for a component's use). */
export function withConcept(site: Site, section: SiteSection, patch: ConceptPatch): Site {
  notConcept(section.kind);
  const now = conceptOf(site, section) ?? conceptGraphicOf(section.variant).sample;
  return setSectionConcept(site, section.id, patched(section.variant, now, patch));
}

function notConcept(kind: SiteSection['kind']): void {
  if (kind !== 'concept')
    throw new SiteRefused(
      'invalid_change',
      `content.concept is a Concept Graphic's rows; this is a ${kind} section (add_section "concept.<graphic>").`,
    );
}
