// @vitest-environment jsdom

// Forms' For You (docs/specs/030-forms/forms.md "Starting a form", "For You"): a form for each of the plan's own card
// types leads Forms, badged For You, its type and question count as chips; choosing one asks for that type's form.
// None without boards, without onTypeForm, or for a type that already has a form.
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Tab } from '@liveplanner/project';
import { presetSetup, type ItemTypeDef } from '@liveplanner/items';
import { resetCommunityStartForTests } from '@liveworkspace/community-ui/start';
import { StartPlanning } from './StartPlanning';

const bug: ItemTypeDef = {
  id: 'bug',
  label: 'Bug',
  newTitle: 'New bug',
  glyph: 'bug',
  color: '#dc2626',
  fields: ['title', 'description', 'status', 'priority', 'due'],
};
const task: ItemTypeDef = { ...bug, id: 'task', label: 'Task', color: '#2563eb' };

let plan: { items: Map<string, { type: string }>; types: ItemTypeDef[] } | null = null;
vi.mock('@/components/plan/PlanContext', () => ({ usePlan: () => plan }));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/components/connect/useConnectStart', () => ({ useConnectStart: () => undefined }));

beforeEach(() => {
  resetCommunityStartForTests();
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ categories: {}, communityEnabled: false })),
  );
  plan = {
    items: new Map([
      ['i1', { type: 'task' }],
      ['i2', { type: 'task' }],
    ]),
    types: [bug, task],
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  plan = null;
});

const board: Tab = {
  id: 'b',
  name: 'Sprint',
  kind: 'board',
  elements: [
    {
      ...createShape('plan-board', 0, 0),
      planBoard: { ...presetSetup('kanban'), addTypes: ['bug', 'task'] },
    },
  ],
};
const bugForm: Tab = {
  id: 'f',
  name: 'Bug Report',
  kind: 'form',
  elements: [],
  form: {
    v: 1,
    heading: 'Bug Report',
    sections: [{ id: 's-1', title: '', questions: [] }],
    destination: { typeId: 'bug', status: presetSetup('kanban').columns[0]!.status },
  },
};

// `null`: no onTypeForm (a default would stand in for undefined).
function mount(tabs: Tab[] | undefined, onTypeForm: ((id: string) => void) | null = vi.fn()) {
  render(
    <StartPlanning
      onPickBoard={vi.fn()}
      onForm={vi.fn()}
      onTypeForm={onTypeForm ?? undefined}
      tabs={tabs}
    />,
  );
  fireEvent.click(
    within(screen.getByRole('navigation', { name: 'Categories' })).getByRole('button', {
      name: /^Forms/,
    }),
  );
  return { onTypeForm };
}
const formIds = () =>
  within(screen.getByRole('region', { name: 'Forms' }))
    .getAllByRole('button')
    .map((b) => b.getAttribute('data-start-card'));

describe('Start Planning: For You forms', () => {
  it('leads Forms with a form per card type, the most used first, badged For You', async () => {
    const { onTypeForm } = mount([board]);
    expect(formIds().slice(0, 3)).toEqual([
      'form:type-form:task',
      'form:type-form:bug',
      'form:blank',
    ]);
    const tile = await screen.findByRole('button', { name: /^Bug Report Form:/ });
    expect(within(tile).getByText('For You')).toBeTruthy();
    expect(within(tile).getByText('Each response adds a Bug card to Sprint.')).toBeTruthy();
    expect(within(tile).getByText('Bug')).toBeTruthy();
    expect(within(tile).getByText('4 Questions')).toBeTruthy();
    // Its picture: the form's controls and the board badge.
    expect(tile.querySelector('[data-starter-goes-to="board"]')).not.toBeNull();
    fireEvent.click(tile);
    expect(onTypeForm).toHaveBeenCalledWith('bug');
  });

  it('skips a type that already has a form', () => {
    mount([board, bugForm]);
    expect(formIds()).toContain('form:type-form:task');
    expect(formIds()).not.toContain('form:type-form:bug');
  });

  it('is found by a search for the type', async () => {
    mount([board]);
    fireEvent.change(screen.getByRole('textbox', { name: /^Find a board/ }), {
      target: { value: 'task form' },
    });
    expect(await screen.findByRole('button', { name: /^Task Form:/ })).toBeTruthy();
  });

  it('shows none, and no error, without boards, tabs, a plan or onTypeForm', () => {
    mount([]);
    expect(formIds().some((id) => id?.startsWith('form:type-form'))).toBe(false);
    cleanup();
    mount(undefined);
    expect(formIds()[0]).toBe('form:blank');
    cleanup();
    mount([board], null);
    expect(formIds()[0]).toBe('form:blank');
    cleanup();
    plan = null;
    mount([board]);
    expect(formIds()[0]).toBe('form:blank');
  });
});
