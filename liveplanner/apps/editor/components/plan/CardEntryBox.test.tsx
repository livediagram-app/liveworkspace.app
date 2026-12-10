// @vitest-environment jsdom

// A cell's title box (docs/specs/026-plan/plan-board.md "Add a card", Work Tracker 1642): Add Card opens it at once,
// Enter adds and opens the next, Shift+Enter opens the card in full, Escape or a press elsewhere ends it, and an empty
// box makes no card.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, type ItemTypeDef } from '@liveplanner/items';
import { AddCardButton } from './AddCardButton';
import { CardEntryBox, type EntryAdd } from './CardEntryBox';
import { ENTRY_CHIP_HINT, ENTRY_LABEL_HINT, ENTRY_NARROW_NAME } from './card-entry';
import { planPalette } from './plan-palette';

vi.mock('@liveworkspace/workbench/hooks/ui/useIsMobileViewport', () => ({
  useIsMobileViewport: () => false,
}));

afterEach(cleanup);

const palette = planPalette('light', {});
const task = ITEM_TYPES.find((t) => t.id === 'task')!;
const note = ITEM_TYPES.find((t) => t.id === 'note')!;
const bug: ItemTypeDef = {
  ...task,
  id: 'bug',
  label: 'Bug',
  newTitle: 'New bug',
  templates: [{ id: 'crash', name: 'Crash', fields: { labels: ['crash'] } }],
};

// A cell as the board wires it: its Add Card, or its open title box; every card made is recorded with its id.
function Cell({
  types = [task, note],
  onAdd,
  onClose = () => {},
}: {
  types?: readonly ItemTypeDef[];
  onAdd: EntryAdd;
  onClose?: (how: 'cancel' | 'done') => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <p>Outside</p>
      {open ? (
        <CardEntryBox
          palette={palette}
          types={types}
          type={types[0]!}
          columnName="To Do"
          onAdd={onAdd}
          onClose={(how) => {
            setOpen(false);
            onClose(how);
          }}
        />
      ) : (
        <AddCardButton palette={palette} onStart={() => setOpen(true)} />
      )}
    </div>
  );
}

const made = () => {
  let n = 0;
  return vi.fn<EntryAdd>(() => `card-${++n}`);
};
const openBox = () => fireEvent.click(screen.getByRole('button', { name: 'Add Card' }));
const box = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Card title in To Do' });
const type = (text: string) =>
  fireEvent.change(document.activeElement!, { target: { value: text } });
const key = (k: string, shiftKey = false) =>
  fireEvent.keyDown(document.activeElement!, { key: k, shiftKey });

describe('Add Card’s title box', () => {
  it('opens at once with the caret in the title, so the first key typed lands there', () => {
    render(<Cell onAdd={made()} />);
    openBox();
    expect(document.activeElement).toBe(box());
    expect(box().placeholder).toBe('Card title');
  });

  it('makes five cards from five titles and Enters, in order, the box staying open and empty', () => {
    const onAdd = made();
    render(<Cell onAdd={onAdd} />);
    openBox();
    for (const title of ['One', 'Two', 'Three', 'Four', 'Five']) {
      type(title);
      key('Enter');
      expect(box().value).toBe('');
      expect(document.activeElement).toBe(box());
    }
    expect(onAdd).toHaveBeenCalledTimes(5);
    expect(onAdd.mock.calls.map(([card]) => card.fields.title)).toEqual([
      'One',
      'Two',
      'Three',
      'Four',
      'Five',
    ]);
    // Each goes after the one the box made last; none is opened.
    expect(onAdd.mock.calls.map(([, how]) => how)).toEqual([
      { open: false, after: null },
      { open: false, after: 'card-1' },
      { open: false, after: 'card-2' },
      { open: false, after: 'card-3' },
      { open: false, after: 'card-4' },
    ]);
    expect(onAdd.mock.calls[0]![0].type).toBe('task');
  });

  it('makes no card from an empty box or one of only spaces', () => {
    const onAdd = made();
    render(<Cell onAdd={onAdd} />);
    openBox();
    key('Enter');
    type('   ');
    key('Enter');
    key('Enter', true);
    expect(onAdd).not.toHaveBeenCalled();
    expect(box()).toBeTruthy();
  });

  it('closes on Escape, making no card and dropping what was typed', () => {
    const onAdd = made();
    const onClose = vi.fn();
    render(<Cell onAdd={onAdd} onClose={onClose} />);
    openBox();
    type('Half a thought');
    key('Escape');
    expect(onAdd).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledWith('cancel');
    expect(screen.getByRole('button', { name: 'Add Card' })).toBeTruthy();
  });

  it('closes on a press elsewhere: empty, with no card; typed, adding it first', () => {
    const onAdd = made();
    const onClose = vi.fn();
    render(<Cell onAdd={onAdd} onClose={onClose} />);
    openBox();
    fireEvent.pointerDown(screen.getByText('Outside'));
    expect(onAdd).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenLastCalledWith('done');
    openBox();
    type('Keep me');
    fireEvent.pointerDown(screen.getByText('Outside'));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0]![0].fields.title).toBe('Keep me');
  });

  it('opens the card in full on Shift+Enter, closing the box', () => {
    const onAdd = made();
    const onClose = vi.fn();
    render(<Cell onAdd={onAdd} onClose={onClose} />);
    openBox();
    type('Needs detail');
    key('Enter', true);
    expect(onAdd).toHaveBeenCalledWith(
      { type: 'task', fields: { title: 'Needs detail' } },
      { open: true, after: null },
    );
    expect(onClose).toHaveBeenCalledWith('done');
  });

  it('offers Open in Full and Add as buttons, Open disabled while empty', () => {
    const onAdd = made();
    render(<Cell onAdd={onAdd} />);
    openBox();
    const open = screen.getByRole('button', { name: 'Open in Full' });
    expect(open.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(open);
    expect(onAdd).not.toHaveBeenCalled();
    type('By the button');
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(onAdd).toHaveBeenCalledWith(expect.anything(), { open: false, after: null });
    type('In full');
    fireEvent.click(screen.getByRole('button', { name: 'Open in Full' }));
    expect(onAdd).toHaveBeenLastCalledWith(expect.anything(), { open: true, after: 'card-1' });
  });

  it('switches the type from its chip before saving', async () => {
    const onAdd = made();
    render(<Cell onAdd={onAdd} />);
    openBox();
    const chip = screen.getByRole('button', { name: 'Card type: Task' });
    fireEvent.click(chip);
    expect(await screen.findByText('Card Type')).toBeTruthy();
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Note' }));
    expect(await screen.findByRole('button', { name: 'Card type: Note' })).toBeTruthy();
    act(() => box().focus());
    type('A thought');
    key('Enter');
    expect(onAdd.mock.calls[0]![0]).toEqual({ type: 'note', fields: { title: 'A thought' } });
  });

  it('starts from a template picked on its chip, the chip naming both', async () => {
    const onAdd = made();
    render(<Cell types={[bug]} onAdd={onAdd} />);
    openBox();
    fireEvent.click(screen.getByRole('button', { name: 'Card type: Bug' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Bug from Crash' }));
    expect(await screen.findByRole('button', { name: 'Card type: Bug · Crash' })).toBeTruthy();
    act(() => box().focus());
    type('App closes on save');
    key('Enter');
    expect(onAdd.mock.calls[0]![0]).toEqual({
      type: 'bug',
      template: 'crash',
      fields: { title: 'App closes on save', labels: ['crash'] },
    });
  });

  it('shows the type as a plain label on a board with one type and no templates', () => {
    render(<Cell types={[task]} onAdd={made()} />);
    openBox();
    expect(screen.queryByRole('button', { name: /Card type/ })).toBeNull();
    expect(screen.getByText('Task')).toBeTruthy();
  });

  it('drops the chip’s name to its small card in a narrow box, keeping it as the name and the hover card', () => {
    render(<Cell types={[bug]} onAdd={made()} />);
    openBox();
    // The box is its own size container, and the name goes visually (never from the accessibility tree) below 13rem.
    expect(document.querySelector('[data-card-entry]')!.className).toContain('@container/entry');
    expect(ENTRY_NARROW_NAME).toBe('@max-[13rem]/entry:sr-only');
    const chip = screen.getByRole('button', { name: 'Card type: Bug' });
    const name = chip.querySelector('[data-card-entry-type-name]')!;
    expect(name.className.split(' ')).toContain(ENTRY_NARROW_NAME);
    expect(name.textContent).toBe('Bug');
    // Its hover card is named by the type and says what the chip does, for anyone who sees only the small card.
    const describedBy = chip.getAttribute('aria-describedby');
    expect(document.getElementById(describedBy!)?.textContent).toBe(ENTRY_CHIP_HINT);
  });

  it('keeps the plain label’s name the same way, with its own hover card', () => {
    render(<Cell types={[task]} onAdd={made()} />);
    openBox();
    const name = document.querySelector('[data-card-entry-type-name]')!;
    expect(name.className.split(' ')).toContain(ENTRY_NARROW_NAME);
    expect(name.textContent).toBe('Task');
    const describedBy = name.closest('[aria-describedby]')?.getAttribute('aria-describedby');
    expect(document.getElementById(describedBy!)?.textContent).toBe(ENTRY_LABEL_HINT);
  });

  it('keeps the typing from the board’s shortcuts and a line break out of the title', () => {
    const onBoardKey = vi.fn();
    const onAdd = made();
    render(
      <div onKeyDown={onBoardKey}>
        <Cell onAdd={onAdd} />
      </div>,
    );
    openBox();
    key('n');
    key('Enter');
    expect(onBoardKey).not.toHaveBeenCalled();
    type('Two\nlines');
    expect(box().value).toBe('Two lines');
  });
});
