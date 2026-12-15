// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ITEM_TYPES, type ItemTypeDef } from '@liveplanner/items';
import { ItemTypeEditor, savedRenames } from './ItemTypeEditor';

// docs/specs/026-plan/card-conditions.md: a custom tab's Show When in Configuration (never on Overview), a broken one
// flagged, and the States tab's renames and Entry Rules, all saved with the type.
const plan: Record<string, unknown> = {};
vi.mock('./PlanContext', () => ({ usePlan: () => plan }));
const track = vi.fn<(...args: unknown[]) => void>();
vi.mock('@/lib/telemetry', () => ({ track: (...args: unknown[]) => track(...args) }));

afterEach(() => {
  cleanup();
  track.mockReset();
});

const POC: ItemTypeDef = {
  ...ITEM_TYPES[1],
  id: 'work',
  label: 'Work',
  statuses: ['todo', 'doing', 'done'],
  fields: [...ITEM_TYPES[1].fields, 'f-poc', 'f-plan', 'f-site'],
  custom: [
    { id: 'f-poc', label: 'POC Needed', kind: 'checkbox' },
    { id: 'f-plan', label: 'POC Plan', kind: 'longtext' },
    { id: 'f-site', label: 'Site', kind: 'link' },
  ],
  tabs: [
    { id: 't-overview', label: 'Overview', fields: ['description'] },
    { id: 't-poc', label: 'POC', fields: ['f-plan'] },
  ],
};

function open(type: ItemTypeDef) {
  const onSave =
    vi.fn<
      (t: ItemTypeDef, r: Readonly<Record<string, string>>, n?: ReadonlyMap<string, string>) => void
    >();
  for (const key of Object.keys(plan)) delete plan[key];
  Object.assign(plan, {
    types: [type],
    items: new Map(),
    people: [],
    statusNames: new Map([
      ['todo', 'To Do'],
      ['doing', 'Doing'],
      ['done', 'Done'],
    ]),
    statusBoards: [{ title: 'Board', statuses: ['todo', 'doing', 'done'] }],
  });
  render(
    <ItemTypeEditor
      type={type}
      types={[type]}
      itemCount={0}
      onSave={onSave}
      onDelete={() => {}}
      onClose={() => {}}
    />,
  );
  return onSave;
}
const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save' }));

describe('a tab’s Show When in the type editor', () => {
  it('offers it on a custom tab, never on Overview, and saves it', () => {
    const onSave = open(POC);
    expect(screen.queryByRole('button', { name: 'Show Overview only when' })).toBeNull();
    // On the Card and Overview both read Always shown.
    expect(screen.getAllByText('Always shown')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Show POC only when' }));
    const group = screen.getByRole('group', { name: 'Show POC when' });
    const field = within(group).getByRole('combobox', { name: 'Field' });
    const offered = within(field)
      .getAllByRole('option')
      .map((o) => o.textContent);
    // Only fields a condition can test: never a Link.
    expect(offered).toContain('POC Needed');
    expect(offered).not.toContain('Site');
    fireEvent.change(field, { target: { value: 'f-poc' } });
    expect(
      within(within(group).getByRole('combobox', { name: 'Test' }))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['is ticked', 'is not ticked']);
    save();
    expect(onSave.mock.lastCall![0].tabs![1]!.showWhen).toEqual({ field: 'f-poc', op: 'ticked' });
    expect(track).toHaveBeenCalledWith('Plan', 'Changed', 'TabCondition');
  });

  it('waits for a value, then removes the condition with its cross', () => {
    const onSave = open({
      ...POC,
      tabs: [POC.tabs![0]!, { ...POC.tabs![1]!, showWhen: { field: 'f-poc', op: 'ticked' } }],
    });
    const group = screen.getByRole('group', { name: 'Show POC when' });
    fireEvent.change(within(group).getByRole('combobox', { name: 'Field' }), {
      target: { value: 'f-plan' },
    });
    fireEvent.change(within(group).getByRole('combobox', { name: 'Test' }), {
      target: { value: 'contains' },
    });
    expect(screen.getByText('Add a value to finish it.')).toBeTruthy();
    expect(screen.getByText('Finish the tab’s Show When, or remove it.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remove Show POC when' }));
    save();
    expect(onSave.mock.lastCall![0].tabs![1]!.showWhen).toBeUndefined();
  });

  it('flags one whose field was removed, which then always shows', () => {
    open({
      ...POC,
      fields: POC.fields.filter((f) => f !== 'f-poc'),
      custom: POC.custom!.filter((c) => c.id !== 'f-poc'),
      tabs: [POC.tabs![0]!, { ...POC.tabs![1]!, showWhen: { field: 'f-poc', op: 'ticked' } }],
    });
    expect(
      screen.getByText(/Its field was removed from this type, so this condition is ignored/),
    ).toBeTruthy();
  });
});

describe('the States tab: renames and Entry Rules', () => {
  it('renames a state by its id, and refuses a name another state has', () => {
    const onSave = open(POC);
    fireEvent.click(screen.getByRole('tab', { name: 'States' }));
    const name = screen.getByRole('textbox', { name: 'State 3 name' });
    fireEvent.change(name, { target: { value: 'to do' } });
    expect(name.getAttribute('aria-invalid')).toBe('true');
    const why = screen.getByText('Give each state its own name.');
    expect(name.getAttribute('aria-describedby')).toBe(why.id);
    fireEvent.change(name, { target: { value: 'shipped' } });
    save();
    expect(onSave.mock.lastCall![0].statuses).toEqual(['todo', 'doing', 'done']);
    expect([...onSave.mock.lastCall![2]!]).toEqual([['done', 'Shipped']]);
  });

  it('adds an Entry Rule to a state, saves it, and takes it off again', () => {
    const onSave = open(POC);
    fireEvent.click(screen.getByRole('tab', { name: 'States' }));
    const toggle = screen.getByRole('button', { name: 'Entry Rules for Done, none' });
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('No rules: any card of this type can move into Done.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Add Rule' }));
    const rule = screen.getByRole('group', { name: 'Rule 1 for Done' });
    fireEvent.change(within(rule).getByRole('combobox', { name: 'Field' }), {
      target: { value: 'f-poc' },
    });
    expect(screen.getByRole('button', { name: 'Entry Rules for Done, 1 rule' })).toBeTruthy();
    save();
    expect(onSave.mock.lastCall![0].entryConditions).toEqual({
      done: [{ field: 'f-poc', op: 'ticked' }],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Remove Rule 1 for Done' }));
    save();
    expect(onSave.mock.lastCall![0].entryConditions).toBeUndefined();
    expect(track).toHaveBeenCalledWith('Plan', 'Changed', 'StateEntryRule');
  });

  it('saves only real renames, in Title Case', () => {
    const statuses = [{ status: 'done', name: 'Done' }];
    expect([...savedRenames(new Map([['done', 'done']]), statuses)]).toEqual([]);
    expect([...savedRenames(new Map([['done', '  ']]), statuses)]).toEqual([]);
    expect([...savedRenames(new Map([['done', 'all done']]), statuses)]).toEqual([
      ['done', 'All Done'],
    ]);
  });
});
