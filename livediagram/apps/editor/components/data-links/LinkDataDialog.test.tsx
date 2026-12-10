// @vitest-environment jsdom
// Link to Data (docs/specs/009-elements/data-links.md "Link to Data"): the person's plans, the plan's Sheets and Boards,
// the row whose key matches the shape's words picked first, Link Row with Status Colours as a first look; Many Shapes
// by Key counting the rows and shapes that match and linking each matching shape to its own row; a plan that can't be
// opened said so.
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element, ShapeElement } from '@livediagram/document';
import type { PlanRecordsRead } from '@liveworkspace/index-client';
import { LinkDataDialog, type LinkResult } from './LinkDataDialog';

const index = vi.hoisted(() => ({
  listItems: vi.fn(),
  listSheets: vi.fn(),
  listPlanData: vi.fn(),
  readPlanRecords: vi.fn(),
}));
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({ indexClient: index }));

afterEach(() => vi.clearAllMocks());

const READ: PlanRecordsRead = {
  itemId: 'P1',
  itemName: 'Infra Status',
  kind: 'rows',
  sourceName: 'Services',
  tabId: 't2',
  fields: ['Service', 'Status', 'Owner'],
  records: [
    { id: 'r1', n: '2', values: ['Search', 'Up', 'Bo'] },
    { id: 'r2', n: '3', values: ['Payments', 'Down', 'Ada'] },
    { id: 'r3', n: '4', values: ['Auth', 'Degraded', ''] },
  ],
  choices: {
    Status: [
      { v: 'Up', c: '#10b981' },
      { v: 'Down', c: '#e11d48' },
    ],
  },
  readAt: 1,
};

const shape = (id: string, label: string, extra: Record<string, unknown> = {}) =>
  ({
    id,
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 100,
    height: 60,
    label,
    fillColor: '#ffffff',
    ...extra,
  }) as ShapeElement;

function arrange(plansFail = false) {
  index.listItems.mockImplementation(async () =>
    plansFail ? Promise.reject(new Error('x')) : { items: [{ id: 'P1', title: 'Infra Status' }] },
  );
  index.listSheets.mockResolvedValue({
    sheets: [{ id: 's1', name: 'Services', tabId: 't2', a1: 'A1:C4' }],
  });
  index.listPlanData.mockResolvedValue({ boards: [{ id: 't1', name: 'Roadmap', tabId: 't1' }] });
  index.readPlanRecords.mockResolvedValue(READ);
}

describe('One Row or Card', () => {
  it("picks the row matching the shape's words and links it with Status Colours", async () => {
    arrange();
    const onLink = vi.fn();
    const target = shape('a', 'Payments');
    render(
      <LinkDataDialog element={target} tabElements={[target]} onLink={onLink} onClose={vi.fn()} />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Infra Status' }));
    const rows = await screen.findByRole('radiogroup', { name: 'Rows' });
    expect(within(rows).getByRole('radio', { checked: true }).textContent).toContain('Payments');
    expect(index.readPlanRecords).toHaveBeenCalledWith(
      'P1',
      { kind: 'rows', sheetId: 's1' },
      expect.anything(),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Link Row' }));
    const { links } = onLink.mock.calls[0]![0] as LinkResult;
    const made = links.get('a')!;
    expect(made).toMatchObject({
      plan: 'P1',
      source: { kind: 'row', sheetId: 's1', row: 'r2' },
      badge: 'Status',
      base: { fillColor: '#ffffff' },
    });
    expect(made.rules.map((r) => r.value)).toEqual(['Up', 'Down']);
  });

  it('links another row when one is picked', async () => {
    arrange();
    const onLink = vi.fn();
    const target = shape('a', 'Unknown');
    render(
      <LinkDataDialog element={target} tabElements={[target]} onLink={onLink} onClose={vi.fn()} />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Infra Status' }));
    const rows = await screen.findByRole('radiogroup', { name: 'Rows' });
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Link Row' }).disabled).toBe(true);
    fireEvent.click(within(rows).getByText('Auth').closest('button')!);
    fireEvent.click(screen.getByRole('button', { name: 'Link Row' }));
    expect((onLink.mock.calls[0]![0] as LinkResult).links.get('a')!.source).toMatchObject({
      row: 'r3',
    });
  });
});

describe('Many Shapes by Key', () => {
  it('counts what matches and links each matching shape to its own row', async () => {
    arrange();
    const onLink = vi.fn();
    const tab: Element[] = [
      shape('a', 'Payments'),
      shape('b', ' search '),
      shape('c', 'Billing'),
      shape('d', 'Auth', { locked: true }),
    ];
    render(
      <LinkDataDialog
        element={tab[0] as ShapeElement}
        tabElements={tab}
        onLink={onLink}
        onClose={vi.fn()}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: /Many Shapes by Key/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Infra Status' }));
    const note = await screen.findByText(/Each shape on this tab whose words match a Service/);
    expect(note.textContent).toContain('2 of 3 rows match');
    expect(note.textContent).toContain('1 shape has no row');
    fireEvent.click(screen.getByRole('button', { name: 'Link 2 Shapes' }));
    const { links } = onLink.mock.calls[0]![0] as LinkResult;
    expect([...links.keys()]).toEqual(['a', 'b']);
    expect(links.get('b')!.source).toEqual({
      kind: 'key',
      sheetId: 's1',
      column: 'Service',
      value: 'search',
    });
  });
});

it("says when the plans can't be listed", async () => {
  arrange(true);
  const target = shape('a', 'Payments');
  render(
    <LinkDataDialog element={target} tabElements={[target]} onLink={vi.fn()} onClose={vi.fn()} />,
  );
  expect(await screen.findByText("Couldn't load your plans")).toBeTruthy();
});
