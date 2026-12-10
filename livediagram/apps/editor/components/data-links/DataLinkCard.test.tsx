// @vitest-environment jsdom
// The row card (docs/specs/009-elements/data-links.md "The row card"): a live record's fields, when it was read, the
// rule that matched and Open in liveplanner at the record; Rules for an Editor only; the no-access state with no
// values and Request Access; the missing, paused and reading states.
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { indexRecords, statusColourRules, type ShapeDataLink } from '@livediagram/document';
import type { PlanRecordsRead } from '@liveworkspace/index-client';
import { DataLinkCardBody, recordHref } from './DataLinkCard';
import { viewOf } from './data-link-view';
import type { DataLinkActions } from './data-link-store';

const index = vi.hoisted(() => ({ requestAccess: vi.fn() }));
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({ indexClient: index }));

afterEach(() => vi.clearAllMocks());

const READ: PlanRecordsRead = {
  itemId: 'P1',
  itemName: 'Infra Status',
  kind: 'rows',
  sourceName: 'Services',
  tabId: 't2',
  fields: ['Service', 'Status', 'Owner'],
  records: [{ id: 'r3', n: '4', values: ['Payments', 'Down', 'Ada K.'] }],
  choices: {},
  readAt: Date.now() - 12_000,
};
const LINK: ShapeDataLink = {
  plan: 'P1',
  source: { kind: 'row', sheetId: 's1', row: 'r3' },
  rules: statusColourRules('Status'),
  base: {},
};
const actions = (canEdit: boolean, signedIn = true): DataLinkActions => ({
  canEdit,
  signedIn,
  openLink: vi.fn(),
  openRules: vi.fn(),
  openCard: vi.fn(),
});
const live = viewOf(LINK, { state: 'live', read: READ, index: indexRecords(READ) });

describe('a live record', () => {
  it('shows its fields, where it sits, the rule that matched and Open in liveplanner', () => {
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    render(<DataLinkCardBody view={live} name="Payments" actions={actions(false)} elementId="a" />);
    expect(screen.getByText('Row 4 · Services')).toBeTruthy();
    expect(screen.getByText('Ada K.')).toBeTruthy();
    expect(screen.getByText('Rule matched: Status is Down')).toBeTruthy();
    expect(screen.getByText(/^Updated /)).toBeTruthy();
    // A Viewer gets no Rules.
    expect(screen.queryByRole('button', { name: 'Rules' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Open in liveplanner' }));
    expect(open.mock.calls[0]![0]).toMatch(/\/P1#t=t2$/);
  });

  it('offers an Editor the rules', () => {
    const a = actions(true);
    render(<DataLinkCardBody view={live} name="Payments" actions={a} elementId="a" />);
    fireEvent.click(screen.getByRole('button', { name: 'Rules' }));
    expect(a.openRules).toHaveBeenCalledWith('a');
  });

  it('opens a card at its item', () => {
    const card = viewOf(
      { ...LINK, source: { kind: 'card', boardId: 't1', card: 'c9' } },
      { state: 'live', read: { ...READ, kind: 'cards' }, index: indexRecords(READ) },
    );
    expect(recordHref(card, 'liveplanner.app')).toMatch(/#item=c9$/);
  });
});

describe('without values', () => {
  it("says a reader without access can't open the plan, shows no values, and asks for access", async () => {
    index.requestAccess.mockResolvedValue({});
    const { container } = render(
      <DataLinkCardBody
        view={viewOf(LINK, { state: 'locked' })}
        name="Payments"
        actions={actions(false)}
        elementId="a"
      />,
    );
    expect(screen.getByText("Linked to a plan you can't open")).toBeTruthy();
    expect(container.textContent).not.toContain('Infra Status');
    fireEvent.click(screen.getByRole('button', { name: 'Request Access' }));
    expect(await screen.findByText("Asked. You'll hear when it's shared with you.")).toBeTruthy();
    expect(index.requestAccess).toHaveBeenCalledWith('P1');
  });

  it('offers no Request Access to a reader not signed in', () => {
    render(
      <DataLinkCardBody
        view={viewOf(LINK, { state: 'locked' })}
        name="Payments"
        actions={actions(false, false)}
        elementId="a"
      />,
    );
    expect(screen.queryByRole('button', { name: 'Request Access' })).toBeNull();
  });

  it('says a row is gone, the plan paused, or a read on its way', () => {
    const { rerender } = render(
      <DataLinkCardBody
        view={viewOf(
          { ...LINK, source: { kind: 'row', sheetId: 's1', row: 'gone' } },
          {
            state: 'live',
            read: READ,
            index: indexRecords(READ),
          },
        )}
        name="Payments"
        actions={actions(false)}
        elementId="a"
      />,
    );
    expect(screen.getByText(/This row is no longer in Services/)).toBeTruthy();
    rerender(
      <DataLinkCardBody
        view={viewOf(LINK, { state: 'paused' })}
        name="P"
        actions={actions(false)}
        elementId="a"
      />,
    );
    expect(screen.getByText(/Can't reach the plan right now/)).toBeTruthy();
    rerender(
      <DataLinkCardBody
        view={viewOf(LINK, undefined)}
        name="P"
        actions={actions(false)}
        elementId="a"
      />,
    );
    expect(screen.getByRole('status', { name: 'Reading the plan' })).toBeTruthy();
  });
});
