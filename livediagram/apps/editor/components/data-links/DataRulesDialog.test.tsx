// @vitest-environment jsdom
// Data Rules (docs/specs/009-elements/data-links.md "Data Rules"): the rule that matches now marked, rules added, moved,
// removed and preset by Status Colours, Label and Badge picked, Save handing them on; Unlink and Unlink All; a reader
// who can't open the plan offered only Unlink.
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  indexRecords,
  statusColourRules,
  type ShapeDataLink,
  type ShapeElement,
} from '@livediagram/document';
import type { PlanRecordsRead } from '@liveworkspace/index-client';
import { DataRulesDialog, type RulesPatch } from './DataRulesDialog';
import { viewOf } from './data-link-view';

const READ: PlanRecordsRead = {
  itemId: 'P1',
  itemName: 'Infra Status',
  kind: 'rows',
  sourceName: 'Services',
  tabId: 't2',
  fields: ['Service', 'Status', 'Owner'],
  records: [{ id: 'r3', n: '4', values: ['Payments', 'Down', 'Ada'] }],
  choices: {
    Status: [
      { v: 'Up', c: '#10b981' },
      { v: 'Down', c: '#e11d48' },
    ],
  },
  readAt: 1,
};
const LINK: ShapeDataLink = {
  plan: 'P1',
  source: { kind: 'row', sheetId: 's1', row: 'r3' },
  rules: statusColourRules('Status'),
  badge: 'Status',
  base: {},
};
const element = (link: ShapeDataLink = LINK) =>
  ({
    id: 'a',
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 100,
    height: 60,
    label: 'Payments',
    dataLink: link,
  }) as ShapeElement & { dataLink: ShapeDataLink };
const live = (link: ShapeDataLink = LINK) =>
  viewOf(link, { state: 'live', read: READ, index: indexRecords(READ) });

function open(extra: Partial<Parameters<typeof DataRulesDialog>[0]> = {}) {
  const onSave = vi.fn();
  const onUnlink = vi.fn();
  render(
    <DataRulesDialog
      element={element()}
      view={live()}
      followers={1}
      canEdit
      onSave={onSave}
      onUnlink={onUnlink}
      onClose={vi.fn()}
      {...extra}
    />,
  );
  return { onSave, onUnlink };
}

describe('Data Rules', () => {
  it('says what the shape follows and marks the rule that matches now', () => {
    open();
    expect(
      screen.getByText(
        'Payments follows Infra Status › Services, row 4. The first rule that matches styles it.',
      ),
    ).toBeTruthy();
    const rows = document.querySelectorAll('[data-rule-row]');
    expect(rows).toHaveLength(3);
    expect(rows[2]!.textContent).toContain('Matches now');
  });

  it('removes, moves and adds rules, picks the label, and saves them', () => {
    const { onSave } = open();
    fireEvent.click(screen.getByRole('button', { name: 'Remove rule 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Move rule 2 up' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add Rule' }));
    fireEvent.change(screen.getByRole('combobox', { name: 'Rule 3 test' }), {
      target: { value: 'filled' },
    });
    fireEvent.change(screen.getByRole('combobox', { name: 'Label shows' }), {
      target: { value: 'Owner' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    const patch = onSave.mock.calls[0]![0] as RulesPatch;
    expect(patch.rules.map((r) => r.value ?? r.op)).toEqual(['Down', 'Degraded', 'filled']);
    expect(patch.rules[2]).not.toHaveProperty('value');
    expect(patch).toMatchObject({ label: 'Owner', badge: 'Status' });
  });

  it("presets Status Colours from the field's coloured choices", () => {
    const { onSave } = open({
      element: element({ ...LINK, rules: [] }),
      view: live({ ...LINK, rules: [] }),
    });
    fireEvent.click(screen.getByRole('button', { name: 'Status Colours' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect((onSave.mock.calls[0]![0] as RulesPatch).rules.map((r) => r.look.stroke)).toEqual([
      '#10b981',
      '#e11d48',
    ]);
  });

  it('unlinks one, or every shape a key link joined', () => {
    const key: ShapeDataLink = {
      ...LINK,
      source: { kind: 'key', sheetId: 's1', column: 'Service', value: 'Payments' },
    };
    const { onUnlink } = open({ element: element(key), view: live(key), followers: 4 });
    expect(
      screen.getByText(
        '4 shapes follow Services by Service. The first rule that matches styles each.',
      ),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Unlink All' }));
    expect(onUnlink).toHaveBeenCalledWith(true);
    fireEvent.click(screen.getByRole('button', { name: 'Unlink' }));
    expect(onUnlink).toHaveBeenLastCalledWith(false);
  });

  it("offers only Unlink to an Editor who can't open the plan", () => {
    open({ view: viewOf(LINK, { state: 'locked' }) });
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add Rule' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Unlink' })).toBeTruthy();
  });
});
