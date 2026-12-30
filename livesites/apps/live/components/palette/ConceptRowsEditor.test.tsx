// @vitest-environment jsdom

// A concept graphic's rows (docs/specs/009-elements/concept-graphics.md): a label each and a note where its kind draws
// one, added, removed and reordered in the row list (row-list-editor.tsx).

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ConceptRowsEditor } from './ConceptRowsEditor';

afterEach(cleanup);

// A row's More menu, then one of its verbs (row-list-editor.tsx).
function fromMenu(row: string, verb: string) {
  fireEvent.click(screen.getByRole('button', { name: `More for ${row}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: verb }));
}

const off = (el: HTMLElement) =>
  el.getAttribute('aria-disabled') === 'true' || (el as HTMLButtonElement).disabled === true;

describe('ConceptRowsEditor', () => {
  const rows = [{ label: 'Plan', note: 'Q1' }, { label: 'Build' }];

  it('edits a label and a note, committing on blur, and adds a numbered row', () => {
    const onChange = vi.fn();
    render(
      <ConceptRowsEditor rows={rows} min={1} max={3} noun="Layer" notes onChange={onChange} />,
    );
    const note = screen.getByRole('textbox', { name: 'Layer 2 note' });
    fireEvent.change(note, { target: { value: '9' } });
    fireEvent.blur(note);
    expect(onChange).toHaveBeenLastCalledWith([
      { label: 'Plan', note: 'Q1' },
      { label: 'Build', note: '9' },
    ]);
    fireEvent.click(screen.getByRole('button', { name: 'Add Layer' }));
    // The draft keeps the edit, so the add and the move carry it.
    const edited = [rows[0], { label: 'Build', note: '9' }];
    expect(onChange).toHaveBeenLastCalledWith([...edited, { label: 'Layer 3' }]);
    fromMenu('Plan', 'Move Later');
    expect(onChange).toHaveBeenLastCalledWith([edited[1], edited[0]]);
  });

  it('shows no note where the kind draws none, and stops at its bounds', () => {
    render(
      <ConceptRowsEditor
        rows={rows}
        min={2}
        max={2}
        noun="Tier"
        notes={false}
        onChange={vi.fn()}
      />,
    );
    expect(screen.queryByRole('textbox', { name: 'Tier 1 note' })).toBeNull();
    expect(off(screen.getByRole('button', { name: 'Add Tier' }))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'More for Plan' }));
    expect(off(screen.getByRole('menuitem', { name: /Remove/ }))).toBe(true);
  });

  // site-editor.md "A Concept Graphic section's Rows": in a narrow panel each row is a card, its label and note
  // growing to fit their words, Enter ending the edit.
  it('draws each row as a card when stacked, whose fields end their edit on Enter', () => {
    const onChange = vi.fn();
    const { container } = render(
      <ConceptRowsEditor
        rows={rows}
        min={1}
        max={4}
        noun="Stage"
        notes
        noteNoun="When"
        stacked
        onChange={onChange}
      />,
    );
    expect(container.querySelectorAll('[data-row-card]')).toHaveLength(2);
    const label = screen.getByRole('textbox', { name: 'Stage 1' });
    expect(label.tagName).toBe('TEXTAREA');
    expect(
      screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Stage 2 note' }).placeholder,
    ).toBe('When');
    label.focus();
    fireEvent.change(label, { target: { value: 'Plan\nit' } });
    fireEvent.keyDown(label, { key: 'Enter' });
    expect(document.activeElement).not.toBe(label);
    expect(onChange).toHaveBeenLastCalledWith([{ label: 'Plan it', note: 'Q1' }, rows[1]]);
    fromMenu('Plan it', 'Duplicate');
    expect(onChange).toHaveBeenLastCalledWith([
      { label: 'Plan it', note: 'Q1' },
      { label: 'Plan it', note: 'Q1' },
      rows[1],
    ]);
  });
});

describe('the row list', () => {
  const rows = [{ label: 'Plan' }, { label: 'Build' }, { label: 'Ship' }];
  const labels = (onChange: ReturnType<typeof vi.fn>) =>
    (onChange.mock.lastCall![0] as { label: string }[]).map((r) => r.label);
  const renderRows = () => {
    const onChange = vi.fn();
    render(
      <ConceptRowsEditor
        rows={rows}
        min={2}
        max={5}
        noun="Step"
        notes={false}
        onChange={onChange}
      />,
    );
    return onChange;
  };

  it('reorders a row from its menu, which leaves out a move past the start', () => {
    const onChange = renderRows();
    fireEvent.click(screen.getByRole('button', { name: 'More for Plan' }));
    expect(screen.queryByRole('menuitem', { name: 'Move Earlier' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move Later' }));
    expect(labels(onChange)).toEqual(['Build', 'Plan', 'Ship']);
  });

  it('moves a row with Alt+Down in its field, and not past the start with Alt+Up', () => {
    const onChange = renderRows();
    const first = screen.getByRole('textbox', { name: 'Step 1' });
    fireEvent.keyDown(first, { key: 'ArrowUp', altKey: true });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.keyDown(first, { key: 'ArrowDown', altKey: true });
    expect(labels(onChange)).toEqual(['Build', 'Plan', 'Ship']);
  });
});
