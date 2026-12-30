// @vitest-environment jsdom
// A Cards section's choices (docs/specs/050-connected-content/connected-content.md "Field mapping"): Show From a board
// or a sheet, a filter that waits for its words, each part's field by id, and what is said when one has gone.
import { useState } from 'react';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ConnectedState, SectionSource } from '@livesites/design/site';
import { fixtureCards, fixtureCardsOutline } from '@liveworkspace/connected-content/fixtures-more';
import { CardsOptions } from './CardsOptions';
import { cardsPatch, draftFrom, draftSource, type ConnectDraft } from './connect-draft';

afterEach(cleanup);

type CardsLink = Extract<SectionSource, { kind: 'cards' }>;
const made = vi.fn<(link: SectionSource | null) => void>();
const start = (over: Partial<ConnectDraft> = {}): ConnectDraft => {
  const d: ConnectDraft = {
    ...draftFrom(undefined, '/j', 'menu'),
    picked: {
      kind: 'cards',
      app: 'liveplanner',
      itemId: 'plan_menu',
      name: 'Menu',
      detail: '',
      updatedAt: 0,
    },
    cardsOutline: fixtureCardsOutline(),
    ...over,
  };
  return { ...d, ...cardsPatch(d, {}) };
};

function Host({ first, state }: { first: ConnectDraft; state?: ConnectedState }) {
  const [draft, setDraft] = useState(first);
  return (
    <CardsOptions
      draft={draft}
      state={state}
      onChange={(p) => {
        const next = { ...draft, ...p };
        setDraft(next);
        made(draftSource('cards', next));
      }}
    />
  );
}
const last = () => made.mock.lastCall![0] as CardsLink;
const pick = (name: string, value: string) =>
  fireEvent.change(screen.getByRole('combobox', { name }), { target: { value } });

describe('the choices of a Cards section', () => {
  it('offers the boards and the sheets, and maps a sheet by its column ids', () => {
    render(<Host first={start()} />);
    const from = screen.getByRole('combobox', { name: 'Show From' });
    expect(within(from).getByRole('group', { name: 'Sheets' }).children).toHaveLength(3);
    pick('Show From', 'sheet:sheet_menu');
    expect(last()).toMatchObject({
      sheet: 'sheet_menu',
      slots: { title: 'm-dish', price: 'm-price', body: 'm-words' },
    });
    expect(screen.getByText('Which Rows')).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: 'Hide Done Cards' })).toBeNull();
    pick('Price', '');
    expect(last().slots?.price).toBe('');
    pick('Group By', 'm-course');
    expect(last().groupBy).toBe('m-course');
  });

  it('filters only once there are words to match, on Enter or on leaving the field', () => {
    render(<Host first={start({ sheet: 'sheet_menu' })} />);
    made.mockClear();
    pick('Only Rows Where', 'm-course');
    expect(made).not.toHaveBeenCalled();
    expect(screen.getByText('Every row shows until you fill this in.')).toBeTruthy();
    const is = screen.getByRole('textbox', { name: 'Is' });
    expect(document.getElementById(is.getAttribute('aria-describedby')!)!.textContent).toBe(
      'Every row shows until you fill this in.',
    );
    fireEvent.change(is, { target: { value: ' Mains ' } });
    expect(made).not.toHaveBeenCalled();
    fireEvent.keyDown(is, { key: 'Enter' });
    expect(last()).toMatchObject({ where: 'm-course', is: 'Mains' });
    fireEvent.blur(is);
    expect(made).toHaveBeenCalledTimes(1);
    pick('Only Rows Where', '');
    expect(last()).not.toHaveProperty('where');
  });

  it('reads Missing where a chosen field has gone, says so, and takes another', () => {
    render(<Host first={start({ slots: { price: 'f-gone' } })} />);
    const price = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Price' });
    expect(price.selectedOptions[0]!.textContent).toBe('Missing');
    const note = document.getElementById(price.getAttribute('aria-describedby')!)!;
    expect(note.textContent).toMatch(/^This field was deleted or changed, so this part is empty/);
    expect(price.getAttribute('aria-invalid')).toBe('true');
    pick('Price', 'f-price');
    expect(price.getAttribute('aria-invalid')).toBeNull();
    expect(last().slots?.price).toBe('f-price');
    expect(price.getAttribute('aria-describedby')).toBeNull();
  });

  it("says what a sheet's gone columns do", () => {
    const gone = { groupBy: 'x1', where: 'x2', is: 'a', sortBy: 'x3' };
    render(<Host first={start({ sheet: 'sheet_menu', ...gone })} />);
    // The warning describes the select; its name stays its label.
    const where = screen.getByRole('combobox', { name: 'Only Rows Where' });
    expect(document.getElementById(where.getAttribute('aria-describedby')!)!.textContent).toMatch(
      /so no rows show/,
    );
    expect(screen.getByRole('combobox', { name: 'Sort' })).toBeTruthy();
    expect(screen.getByText(/so the rows aren't grouped/)).toBeTruthy();
    expect(screen.getByText(/so no rows show/)).toBeTruthy();
    expect(screen.getByText(/so the rows are in the sheet's order/)).toBeTruthy();
  });

  it('says when a sheet has gone, and when the count cuts the list', () => {
    const { unmount } = render(<Host first={start({ sheet: 'away' })} />);
    const from = screen.getByRole<HTMLSelectElement>('combobox', { name: 'Show From' });
    expect(from.selectedOptions[0]!.textContent).toBe('Missing');
    unmount();
    const state = fixtureCards({ kind: 'cards', itemId: 'plan_menu', count: 6 }, 'Menu');
    render(<Host first={start({ cardsCount: 6 })} state={state} />);
    expect(screen.getByRole('status').textContent).toBe('Showing 6 of 11.');
  });

  it('holds a skeleton until the plan has answered', () => {
    render(<Host first={{ ...start(), cardsOutline: null }} />);
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy();
  });
});
