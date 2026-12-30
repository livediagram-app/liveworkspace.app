// @vitest-environment jsdom

// The web components' menu row editors (docs/specs/009-elements/web-components-and-no-groups.md): add / remove / reorder,
// bounded by each kind's minimum and maximum.

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createShape,
  NAV_LINKS_MAX,
  PROCESS_MIN_STEPS,
  STATS_MIN,
  type WebRows,
} from '@livesites/design';

import {
  ConceptRowsEditor,
  hasWebRowsSection,
  TextRowsEditor,
  WebRowsEditor,
} from './context-menu-web-editors';

afterEach(cleanup);

// A row's More menu, then one of its verbs (row-list-editor.tsx).
function fromMenu(row: string, verb: string) {
  fireEvent.click(screen.getByRole('button', { name: `More for ${row}` }));
  fireEvent.click(screen.getByRole('menuitem', { name: verb }));
}

const off = (el: HTMLElement) =>
  el.getAttribute('aria-disabled') === 'true' || (el as HTMLButtonElement).disabled === true;

function renderSection(shape: Parameters<typeof createShape>[0], patch: object = {}) {
  const onSetRows = vi.fn<(rows: WebRows) => void>();
  render(
    <WebRowsEditor target={{ ...createShape(shape, 0, 0), ...patch }} onSetRows={onSetRows} />,
  );
  return onSetRows;
}

describe('WebRowsEditor (docs/specs/009-elements/web-components-and-no-groups.md)', () => {
  it('only the row-carrying kinds get a section', () => {
    expect(hasWebRowsSection(createShape('stat-row', 0, 0))).toBe(true);
    expect(hasWebRowsSection(createShape('process', 0, 0))).toBe(true);
    expect(hasWebRowsSection(createShape('site-header', 0, 0))).toBe(true);
    expect(hasWebRowsSection(createShape('banner', 0, 0))).toBe(false);
    expect(hasWebRowsSection(createShape('square', 0, 0))).toBe(false);
    // docs/specs/009-elements/concept-graphics.md "Editing": chevrons edit their stages on the canvas instead.
    expect(hasWebRowsSection(createShape('cycle', 0, 0))).toBe(true);
    expect(hasWebRowsSection(createShape('chevrons', 0, 0))).toBe(false);
  });

  it('adds a step and removes one', () => {
    const onSetRows = renderSection('process');
    fireEvent.click(screen.getByRole('button', { name: 'Add Step' }));
    expect(onSetRows).toHaveBeenLastCalledWith({
      processSteps: ['Plan', 'Build', 'Ship', 'Step 4'],
    });
    fromMenu('Plan', 'Remove');
    expect(onSetRows).toHaveBeenLastCalledWith({ processSteps: ['Build', 'Ship'] });
  });

  it('reorders a link from its menu, which leaves out a move past either end', () => {
    const onSetRows = renderSection('site-header');
    fireEvent.click(screen.getByRole('button', { name: 'More for Home' }));
    expect(screen.queryByRole('menuitem', { name: 'Move Earlier' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Move Later' }));
    expect(onSetRows).toHaveBeenLastCalledWith({ navLinks: ['About', 'Home', 'Contact'] });
    cleanup();
    renderSection('site-header');
    fireEvent.click(screen.getByRole('button', { name: 'More for Contact' }));
    expect(screen.queryByRole('menuitem', { name: 'Move Later' })).toBeNull();
    expect(screen.getByRole('menuitem', { name: 'Move Earlier' })).toBeTruthy();
  });

  it('moves a row with Alt+Up and Alt+Down in its field', () => {
    const onSetRows = renderSection('site-header');
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Link 1' }), {
      key: 'ArrowDown',
      altKey: true,
    });
    expect(onSetRows).toHaveBeenLastCalledWith({ navLinks: ['About', 'Home', 'Contact'] });
    onSetRows.mockClear();
    fireEvent.keyDown(screen.getByRole('textbox', { name: 'Link 1' }), {
      key: 'ArrowUp',
      altKey: true,
    });
    expect(onSetRows).not.toHaveBeenCalled();
  });

  it('will not remove below the minimum or add above the maximum, saying why', () => {
    renderSection('process', { processSteps: Array(PROCESS_MIN_STEPS).fill('s') });
    fireEvent.click(screen.getAllByRole('button', { name: 'More for s' })[0]!);
    expect(off(screen.getByRole('menuitem', { name: /Remove/ }))).toBe(true);
    expect(screen.getByText(`${PROCESS_MIN_STEPS} steps at least.`)).toBeTruthy();
    cleanup();
    renderSection('stat-row', { stats: [{ value: '1', caption: 'a' }].slice(0, STATS_MIN) });
    fireEvent.click(screen.getByRole('button', { name: 'More for a' }));
    expect(off(screen.getByRole('menuitem', { name: /Remove/ }))).toBe(true);
    cleanup();
    const onSetRows = renderSection('site-header', { navLinks: Array(NAV_LINKS_MAX).fill('l') });
    const add = screen.getByRole('button', { name: 'Add Link' });
    expect(off(add)).toBe(true);
    fireEvent.click(add);
    expect(onSetRows).not.toHaveBeenCalled();
    fireEvent.click(screen.getAllByRole('button', { name: 'More for l' })[0]!);
    expect(off(screen.getByRole('menuitem', { name: /Duplicate/ }))).toBe(true);
  });

  it('commits a retyped stat on blur', () => {
    const onSetRows = renderSection('stat-row');
    const input = screen.getByRole('textbox', { name: 'Stat 1 caption' });
    fireEvent.change(input, { target: { value: 'Customers' } });
    fireEvent.blur(input);
    expect(onSetRows).toHaveBeenLastCalledWith({
      stats: [
        { value: '1.2k', caption: 'Customers' },
        { value: '98%', caption: 'Uptime' },
        { value: '4.7', caption: 'Rating' },
      ],
    });
  });
});

// docs/specs/009-elements/concept-graphics.md: a concept graphic's rows, a label each and a note where its kind
// draws one.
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

describe('TextRowsEditor', () => {
  it('commits a retyped row on blur and names a new one from its count', () => {
    const onChange = vi.fn();
    render(
      <TextRowsEditor
        rows={['Home', 'Docs']}
        min={1}
        max={5}
        noun="Link"
        addLabel="Add Link"
        nextRow={(n) => `Link ${n + 1}`}
        onChange={onChange}
      />,
    );
    const first = screen.getByRole('textbox', { name: 'Link 1' });
    fireEvent.change(first, { target: { value: 'Start' } });
    fireEvent.blur(first);
    expect(onChange).toHaveBeenLastCalledWith(['Start', 'Docs']);
    fireEvent.click(screen.getByRole('button', { name: 'Add Link' }));
    expect(onChange).toHaveBeenLastCalledWith(['Start', 'Docs', 'Link 3']);
    fromMenu('Start', 'Remove');
    expect(onChange).toHaveBeenLastCalledWith(['Docs']);
  });
});
