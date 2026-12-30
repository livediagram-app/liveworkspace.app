'use client';
// A Concept Graphic section's Rows (docs/specs/004-interface-design/site-editor.md "Right panel"; section-library.md
// "Concept graphics"): a group named for its graphic, its count and most in the label row, holding the canvas's own row
// editor as cards (ConceptRowsEditor stacked: a label each, a note where the graphic draws one, a More menu to move,
// duplicate and remove, a drag by its number, and Add within its bounds) and, for a Cycle or a Hub, its Centre. Each edit is one undo step, and the section's picture redraws with it. A component's use edits the
// component's rows, so every page that shows it changes (conceptOf, setSectionConcept).
import { useId } from 'react';
import { CONCEPT_LABEL_MAX, CONCEPT_ROWS } from '@livesites/design';
import { isComposingKey } from '@livesites/ui';
import {
  conceptGraphicCentre,
  conceptGraphicNotes,
  conceptGraphicOf,
  conceptOf,
  setSectionConcept,
  type Site,
  type SiteConcept,
  type SiteSection,
} from '@livesites/design/site';
import { useFollowingDraft } from '@liveworkspace/workbench/hooks/ui/useFollowingDraft';
import { ConceptRowsEditor } from '@/components/palette/context-menu-web-editors';
import { PanelSection } from '../site-ui';
import { INSIDE_BOX, INSIDE_INPUT, InsideLabel } from './fields';

export function ConceptControls({
  site,
  section,
  commit,
}: {
  site: Site;
  section: SiteSection;
  commit: (fn: (s: Site) => Site) => void;
}) {
  const graphic = conceptGraphicOf(section.variant);
  const concept = conceptOf(site, section) ?? graphic.sample;
  const bounds = CONCEPT_ROWS[graphic.shape];
  const set = (patch: Partial<SiteConcept>) =>
    commit((s) => {
      const now = s.sections.find((x) => x.id === section.id);
      if (!now) return s;
      const was = conceptOf(s, now) ?? conceptGraphicOf(now.variant).sample;
      return setSectionConcept(s, section.id, { ...was, ...patch });
    });
  return (
    <PanelSection
      title={graphic.name}
      aside={
        <span
          data-concept-count=""
          className="text-xs font-medium tabular-nums text-slate-500 dark:text-slate-400"
        >
          {concept.rows.length} of {bounds.max}
        </span>
      }
    >
      {conceptGraphicCentre(graphic) ? (
        <CentreField value={concept.label ?? ''} onChange={(label) => set({ label })} />
      ) : null}
      <ConceptRowsEditor
        rows={concept.rows}
        min={bounds.min}
        max={bounds.max}
        noun={bounds.noun}
        notes={conceptGraphicNotes(graphic)}
        noteNoun={bounds.noteNoun ?? 'Note'}
        stacked
        onChange={(rows) => set({ rows })}
      />
    </PanelSection>
  );
}

/** The centre's words (a Cycle's middle, a Hub's hub), committed on leaving the field. */
function CentreField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId();
  const [draft, setDraft] = useFollowingDraft(value);
  return (
    <div className={`${INSIDE_BOX} mb-3 h-8`}>
      <InsideLabel htmlFor={id}>Centre</InsideLabel>
      <input
        id={id}
        className={INSIDE_INPUT}
        value={draft}
        maxLength={CONCEPT_LABEL_MAX}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={() => {
          if (draft !== value) onChange(draft.trim());
        }}
        onKeyDown={(e) => {
          if (isComposingKey(e.nativeEvent)) return;
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') setDraft(value);
        }}
      />
    </div>
  );
}
