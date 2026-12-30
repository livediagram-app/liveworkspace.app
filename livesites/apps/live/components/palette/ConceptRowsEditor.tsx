'use client';

import { CONCEPT_LABEL_MAX, CONCEPT_NOTE_MAX, type ConceptRow } from '@livesites/design';
import {
  CARD_LABEL,
  CARD_NOTE,
  CELL,
  GrowingLine,
  RowListEditor,
} from '@/components/palette/row-list-editor';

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
