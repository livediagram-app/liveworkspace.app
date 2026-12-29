'use client';

import {
  CONCEPT_LABEL_MAX,
  CONCEPT_NOTE_MAX,
  CONCEPT_ROWS,
  conceptDrawsNotes,
  isConceptShape,
  type ConceptRow,
  CARD_TAG_MAX,
  CARD_TAGS_MAX,
  NAV_LINKS_MAX,
  PROCESS_MAX_STEPS,
  PROCESS_MIN_STEPS,
  STATS_MAX,
  STATS_MIN,
  WEB_TEXT_MAX,
  type ShapeElement,
  type StatItem,
  type WebRows,
} from '@livesites/design';
import { MenuDialogSection } from '@liveworkspace/workbench/components/primitives/MenuDialogSection';
import { conceptTitle } from '@/components/palette/ConceptMenuSection';
import { DataMenuGlyph } from '@liveworkspace/workbench/components/palette/context-menu-data-parts';
import {
  CARD_LABEL,
  CARD_NOTE,
  CELL,
  GrowingLine,
  RowListEditor,
} from '@/components/palette/row-list-editor';

// The web components' row editors (docs/specs/009-elements/web-components-and-no-groups.md), in the Tools flyout beside the
// checklist's and the entity's: a stat row's cards, a process's steps and a
// header's links. The canvas edits each row's WORDS in place; this is where
// rows are added, removed and reordered, bounded to each kind's min and max (the shell: row-list-editor.tsx).

function StatsEditor({
  stats,
  onChange,
}: {
  stats: StatItem[];
  onChange: (stats: StatItem[]) => void;
}) {
  return (
    <RowListEditor
      rows={stats}
      min={STATS_MIN}
      max={STATS_MAX}
      noun="Stat"
      addLabel="Add Stat"
      newRow={() => ({ value: '0', caption: 'Metric' })}
      onChange={onChange}
      name={(st) => st.caption}
      cells={(st, i, { update, commit, keys }) => (
        <>
          <input
            className={`${CELL} w-24`}
            value={st.value}
            placeholder="value"
            aria-label={`Stat ${i + 1} value`}
            maxLength={WEB_TEXT_MAX}
            onChange={(e) => update((s) => ({ ...s, value: e.target.value }))}
            onBlur={commit}
            onKeyDown={keys}
          />
          <input
            className={`${CELL} flex-1`}
            value={st.caption}
            placeholder="caption"
            aria-label={`Stat ${i + 1} caption`}
            maxLength={WEB_TEXT_MAX}
            onChange={(e) => update((s) => ({ ...s, caption: e.target.value }))}
            onBlur={commit}
            onKeyDown={keys}
          />
        </>
      )}
    />
  );
}

export function TextRowsEditor({
  rows,
  min,
  max,
  noun,
  addLabel,
  nextRow,
  onChange,
  maxLength = WEB_TEXT_MAX,
}: {
  rows: string[];
  min: number;
  max: number;
  noun: string;
  addLabel: string;
  nextRow: (count: number) => string;
  onChange: (rows: string[]) => void;
  // Per-row bound; a card's tags are shorter than a step (docs/specs/009-elements/card.md).
  maxLength?: number;
}) {
  return (
    <RowListEditor
      rows={rows}
      min={min}
      max={max}
      noun={noun}
      addLabel={addLabel}
      newRow={nextRow}
      onChange={onChange}
      name={(text) => text}
      cells={(text, i, { update, commit, keys }) => (
        <input
          className={`${CELL} flex-1`}
          value={text}
          placeholder={noun}
          aria-label={`${noun} ${i + 1}`}
          maxLength={maxLength}
          onChange={(e) => update(() => e.target.value)}
          onBlur={commit}
          onKeyDown={keys}
        />
      )}
    />
  );
}

// A concept graphic's rows (docs/specs/009-elements/concept-graphics.md "Editing"): a label each, and a note where the
// kind draws one (a layer's side note, a funnel tier's value), in the web components' row shell. `stacked`, for a
// narrow panel (a site's Design panel), makes each row a card: the label its first line and the note under it, each
// growing to fit its words.
export function ConceptRowsEditor({
  rows,
  min,
  max,
  noun,
  notes,
  noteNoun = 'Note',
  stacked = false,
  onChange,
}: {
  rows: ConceptRow[];
  min: number;
  max: number;
  noun: string;
  notes: boolean;
  // What a row's note is called, its placeholder: a milestone's is its When.
  noteNoun?: string;
  // Each row a card, the note under the label rather than beside it.
  stacked?: boolean;
  onChange: (rows: ConceptRow[]) => void;
}) {
  return (
    <RowListEditor<ConceptRow>
      rows={rows}
      min={min}
      max={max}
      noun={noun}
      addLabel={`Add ${noun}`}
      newRow={(count) => ({ label: `${noun} ${count + 1}` })}
      onChange={onChange}
      name={(row) => row.label}
      layout={stacked ? 'card' : 'row'}
      cells={(row, i, { update, commit, keys }) =>
        stacked ? (
          <>
            <GrowingLine
              className={CARD_LABEL}
              value={row.label}
              placeholder={noun}
              label={`${noun} ${i + 1}`}
              maxLength={CONCEPT_LABEL_MAX}
              onValue={(label) => update((r) => ({ ...r, label }))}
              onCommit={commit}
              onKeys={keys}
            />
            {notes ? (
              <GrowingLine
                className={CARD_NOTE}
                value={row.note ?? ''}
                placeholder={noteNoun}
                label={`${noun} ${i + 1} note`}
                maxLength={CONCEPT_NOTE_MAX}
                onValue={(note) => update((r) => ({ ...r, note }))}
                onCommit={commit}
                onKeys={keys}
              />
            ) : null}
          </>
        ) : (
          <>
            <input
              className={`${CELL} flex-1`}
              value={row.label}
              placeholder={noun}
              aria-label={`${noun} ${i + 1}`}
              maxLength={CONCEPT_LABEL_MAX}
              onChange={(e) => update((r) => ({ ...r, label: e.target.value }))}
              onBlur={commit}
              onKeyDown={keys}
            />
            {notes ? (
              <input
                className={`${CELL} w-24`}
                value={row.note ?? ''}
                placeholder={noteNoun}
                aria-label={`${noun} ${i + 1} note`}
                maxLength={CONCEPT_NOTE_MAX}
                onChange={(e) => update((r) => ({ ...r, note: e.target.value }))}
                onBlur={commit}
                onKeyDown={keys}
              />
            ) : null}
          </>
        )
      }
    />
  );
}

// What the element's rows are called, or null for an element that has none: the menu row's name and the dialog's.
export function webRowsTitle(target: ShapeElement): string | null {
  if (target.shape === 'stat-row') return 'Stats';
  if (target.shape === 'process') return 'Steps';
  if (target.shape === 'site-header') return 'Links';
  // A concept graphic's row is named for the graphic: its dialog holds its settings as well as its rows.
  if (isConceptShape(target.shape) && target.shape !== 'chevrons')
    return conceptTitle(target.shape);
  if (target.shape === 'card') return 'Tags';
  return null;
}

// The one row a row-carrying element shows in its menu (canvas-and-palette.md "A category that opens a dialog"):
// named for its rows (Stats, Steps, Links, Tags) or, for a concept graphic, for the graphic (Layer Stack, Pyramid, Funnel, Cycle ...), it opens them in their dialog. Nothing for any other element.
export function WebRowsMenuSection({
  target,
  onOpen,
}: {
  target: ShapeElement;
  onOpen: () => void;
}) {
  const title = webRowsTitle(target);
  if (!title) return null;
  return <MenuDialogSection title={title} icon={<DataMenuGlyph />} onOpen={onOpen} flush />;
}

// The rows themselves, in their dialog (ElementRowsDialogs): the editor for whichever rows the element carries.
export function WebRowsEditor({
  target,
  onSetRows,
}: {
  target: ShapeElement;
  onSetRows: (rows: WebRows) => void;
}) {
  if (target.shape === 'stat-row') {
    return (
      <>
        <StatsEditor stats={target.stats ?? []} onChange={(stats) => onSetRows({ stats })} />
      </>
    );
  }
  if (target.shape === 'process') {
    return (
      <>
        <TextRowsEditor
          rows={target.processSteps ?? []}
          min={PROCESS_MIN_STEPS}
          max={PROCESS_MAX_STEPS}
          noun="Step"
          addLabel="Add Step"
          nextRow={(n) => `Step ${n + 1}`}
          onChange={(processSteps) => onSetRows({ processSteps })}
        />
      </>
    );
  }
  if (target.shape === 'site-header') {
    return (
      <>
        <TextRowsEditor
          rows={target.navLinks ?? []}
          min={0}
          max={NAV_LINKS_MAX}
          noun="Link"
          addLabel="Add Link"
          nextRow={() => 'Link'}
          onChange={(navLinks) => onSetRows({ navLinks })}
        />
      </>
    );
  }
  // Chevrons edit their stages on the canvas (ConceptRowBar), so they have no Rows section.
  if (isConceptShape(target.shape) && target.shape !== 'chevrons') {
    const bounds = CONCEPT_ROWS[target.shape];
    return (
      <>
        <ConceptRowsEditor
          rows={target.conceptRows ?? []}
          min={bounds.min}
          max={bounds.max}
          noun={bounds.noun}
          notes={conceptDrawsNotes(target)}
          onChange={(conceptRows) => onSetRows({ conceptRows })}
        />
      </>
    );
  }
  if (target.shape === 'card') {
    return (
      <>
        <TextRowsEditor
          rows={target.tags ?? []}
          min={0}
          max={CARD_TAGS_MAX}
          noun="Tag"
          addLabel="Add Tag"
          nextRow={() => 'Tag'}
          maxLength={CARD_TAG_MAX}
          onChange={(tags) => onSetRows({ tags })}
        />
      </>
    );
  }
  return null;
}

// Whether the element gets a row section at all (see WebRowsMenuSection).
export function hasWebRowsSection(target: { type: string; shape?: string }): boolean {
  return (
    target.type === 'shape' &&
    (target.shape === 'stat-row' ||
      target.shape === 'process' ||
      target.shape === 'site-header' ||
      target.shape === 'card' ||
      (isConceptShape(target.shape ?? '') && target.shape !== 'chevrons'))
  );
}
