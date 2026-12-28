// @vitest-environment jsdom
// Data Rules (docs/specs/009-elements/data-links.md "Data Rules") as the editor's build runs its host, through the React
// Compiler: opened before the plan has been read, the dialog follows the record once it is.
import { act, render, screen } from '@testing-library/react';
import { useContext, useEffect } from 'react';
import { expect, it, vi } from 'vitest';
import { statusColourRules, type Element, type ShapeDataLink } from '@livediagram/document';
import type { PlanRecordsRead } from '@liveworkspace/index-client';
import { DataLinkStoreContext, type DataLinkStore } from './data-link-store';

const index = vi.hoisted(() => ({ readPlanRecords: vi.fn() }));
vi.mock('@liveworkspace/workbench/lib/index-client', () => ({ indexClient: index }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('./DataRulesDialog', () => ({
  DataRulesDialog: ({ view }: { view?: { state: string } }) => <p>Record: {view?.state}</p>,
}));

const { DataLinksHost } = await vi.importActual<typeof import('./DataLinksHost')>(
  './DataLinksHost?compiled',
);

const READ: PlanRecordsRead = {
  itemId: 'P1',
  itemName: 'Infra Status',
  kind: 'rows',
  sourceName: 'Services',
  tabId: 't2',
  fields: ['Service', 'Status'],
  records: [
    { id: 'r1', n: '2', values: ['Payments', 'Down'] },
    { id: 'r2', n: '3', values: ['Search', 'Up'] },
  ],
  choices: {},
  readAt: 1,
};
const keyLink = (value: string): ShapeDataLink => ({
  plan: 'P1',
  source: { kind: 'key', sheetId: 's1', column: 'Service', value },
  rules: statusColourRules('Status'),
  base: { fillColor: '#ffffff' },
});

const grabbed: { store: DataLinkStore | null } = { store: null };
function Grab() {
  const store = useContext(DataLinkStoreContext);
  useEffect(() => {
    grabbed.store = store;
  });
  return null;
}
const ELEMENTS = [
  {
    id: 'a',
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 100,
    height: 60,
    label: 'Payments',
    dataLink: keyLink('Payments'),
  } as Element,
];

it('hands Data Rules the record as it is read', async () => {
  let read!: () => void;
  index.readPlanRecords.mockReturnValue(new Promise((resolve) => (read = () => resolve(READ))));
  render(
    <DataLinksHost
      elements={ELEMENTS}
      itemId="D1"
      canEdit
      signedIn
      commit={vi.fn()}
      tick={vi.fn()}
      grantOf={async () => null}
      ready
      offered
      contextMenuOpen={false}
    >
      <Grab />
    </DataLinksHost>,
  );
  act(() => grabbed.store!.actions.openRules('a'));
  expect((await screen.findByText(/^Record:/)).textContent).not.toContain('live');
  await act(async () => read());
  expect(screen.getByText('Record: live')).toBeTruthy();
});
