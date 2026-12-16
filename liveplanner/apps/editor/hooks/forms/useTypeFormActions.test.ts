// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createShape, type Tab } from '@liveplanner/project';
import { effectiveTarget, questionsOf, readForm } from '@liveplanner/forms';
import { presetSetup, type ItemTypeDef } from '@liveplanner/items';
import { track } from '@/lib/telemetry';
import { useTypeFormActions } from './useTypeFormActions';

// A For You form chosen (docs/specs/030-forms/forms.md "For You"): the tab becomes a Form tab for the type, its
// questions mapped, in one commit, making nothing else.

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

const task: ItemTypeDef = {
  id: 'task',
  label: 'Task',
  newTitle: 'New task',
  glyph: 'task',
  color: '#2563eb',
  fields: ['title', 'description', 'status', 'priority', 'due', 'f-area'],
  custom: [
    { id: 'f-area', label: 'Area', kind: 'choice', options: ['Web', 'App'], required: true },
  ],
};
const idea: ItemTypeDef = { ...task, id: 'idea', label: 'Idea', custom: [] };
const setup = { ...presetSetup('kanban'), addTypes: ['task'] };
const board: Tab = {
  id: 'b',
  name: 'Work',
  kind: 'board',
  elements: [{ ...createShape('plan-board', 0, 0), planBoard: setup }],
};
const empty = (name = 'Tab 2', locked?: true): Tab => ({
  id: 'f',
  name,
  elements: [],
  ...(locked ? { locked } : {}),
});

function start(tabs: Tab[], typeId: string) {
  let now = tabs;
  const commits: Tab[][] = [];
  const live = { current: { tabs, itemTypes: { types: [task, idea] } } };
  const { result } = renderHook(() =>
    useTypeFormActions({
      activeId: 'f',
      commitTabs: (map) => {
        now = map(now);
        commits.push(now);
      },
      live,
    }),
  );
  result.current(typeId);
  return { now: () => now, commits };
}

describe('startTypeForm', () => {
  it('makes the tab a Form tab for the type, every question mapped, one commit', () => {
    const { now, commits } = start([board, empty()], 'task');
    expect(commits).toHaveLength(1);
    const tab = now().find((t) => t.id === 'f')!;
    expect(tab).toMatchObject({ kind: 'form', name: 'Task Form' });
    const form = readForm(tab.form)!;
    expect(form.destination).toMatchObject({
      tabId: 'b',
      typeId: 'task',
      status: setup.columns[0]!.status,
    });
    const qs = questionsOf(form);
    expect(qs.map((q) => q.prompt)).toEqual([
      'Title',
      'Description',
      'Priority',
      'Due Date',
      'Area',
    ]);
    expect(qs.every((q) => !effectiveTarget(q, task).broken)).toBe(true);
    expect(qs.find((q) => q.prompt === 'Area')?.required).toBe(true);
    // Nothing else made: the same tabs, no new board.
    expect(now()).toHaveLength(2);
    expect(track).toHaveBeenCalledWith('Form', 'Created', 'FromCardType');
  });

  it('keeps a tab’s own name as the form’s', () => {
    const { now } = start([board, empty('Requests')], 'task');
    expect(now().find((t) => t.id === 'f')).toMatchObject({ name: 'Requests' });
  });

  it('does nothing on a locked tab, an unknown type, or a type no board takes', () => {
    expect(start([board, empty('Tab 2', true)], 'task').commits).toEqual([]);
    expect(start([board, empty()], 'gone').commits).toEqual([]);
    expect(start([board, empty()], 'idea').commits).toEqual([]);
    expect(start([board], 'task').commits).toEqual([]);
  });
});
