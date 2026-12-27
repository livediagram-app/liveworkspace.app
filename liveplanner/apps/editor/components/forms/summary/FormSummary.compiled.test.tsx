// @vitest-environment jsdom
// The Summary of a form on a sheet (docs/specs/030-forms/forms.md "The Summary") as the editor's build runs it, through
// the React Compiler: the rows show once the sheet is fetched, each new one is counted, and a failed fetch says so.
import { act, cleanup, render, screen } from '@testing-library/react';
import { useSyncExternalStore } from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import type { FormDefinition } from '@liveplanner/forms';
import { cellKey, type Cell } from '@liveplanner/sheets';

const world = vi.hoisted(() => {
  let version = 0;
  const listeners = new Set<() => void>();
  const read: { sheet?: unknown; status: string } = { status: 'loading' };
  return {
    read,
    version: () => version,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    tell: () => {
      version++;
      for (const l of listeners) l();
    },
  };
});
const store = { sheet: () => world.read.sheet, status: () => world.read.status, loadTab: vi.fn() };
vi.mock('@/components/plan/PlanContext', () => ({ usePlan: () => null }));
vi.mock('@/components/plan/dashboard/useSheetReader', () => ({
  useSheetStore: () => ({
    store,
    version: useSyncExternalStore(world.subscribe, world.version),
    locale: 'en-GB',
  }),
}));

const { FormSummary } =
  await vi.importActual<typeof import('./FormSummary')>('./FormSummary?compiled');

afterEach(() => {
  cleanup();
  world.read.sheet = undefined;
  world.read.status = 'loading';
});

const FORM: FormDefinition = {
  v: 1,
  heading: 'Feedback',
  sections: [{ id: 's', title: '', questions: [{ id: 'q', type: 'short', prompt: 'Name' }] }],
  sheet: { tabId: 'sheet', sheetId: 'sh', columns: { '#': 'c0', q: 'c1' } },
};

const rowsOf = (names: string[]) => ({
  id: 'sh',
  layout: { rows: names.map((_, i) => `r${i}`), cols: ['c0', 'c1'] },
  cells: new Map<string, Cell>(
    names.flatMap((name, i) => [
      [cellKey(`r${i}`, 'c0'), { input: { n: i + 1 } }],
      [cellKey(`r${i}`, 'c1'), { input: { s: name } }],
    ]),
  ),
});
const show = () =>
  render(
    <FormSummary form={FORM} tabId="form" destinationName="Answers" onOpenResponses={vi.fn()} />,
  );

it('counts the rows once the sheet is read, and again as one arrives', () => {
  show();
  expect(screen.queryByRole('heading', { name: /Response/ })).toBeNull();
  act(() => {
    world.read.sheet = rowsOf(['Ada']);
    world.read.status = 'ready';
    world.tell();
  });
  expect(screen.getByRole('heading', { name: '1 Response' })).toBeTruthy();
  act(() => {
    world.read.sheet = rowsOf(['Ada', 'Cy']);
    world.tell();
  });
  expect(screen.getByRole('heading', { name: '2 Responses' })).toBeTruthy();
});

it('says a failed fetch, with a way to try again', () => {
  show();
  act(() => {
    world.read.status = 'error';
    world.tell();
  });
  expect(screen.getByRole('button', { name: /Retry|Try Again/ })).toBeTruthy();
});
