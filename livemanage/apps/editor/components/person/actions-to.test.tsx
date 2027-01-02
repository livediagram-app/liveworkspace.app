// @vitest-environment jsdom
import { newDetails, type ActionsTo as Where } from '@livemanage/people';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { onScreen } from '@/test/on-screen';
import { ActionsTo, WhereTheyGo } from './ActionsTo';

const index = vi.hoisted(() => ({
  listItems: vi.fn(),
  automationTarget: vi.fn(),
  newPlanForSend: vi.fn(),
}));
vi.mock('@liveworkspace/workbench/lib/index-client', async (real) => ({
  ...(await real<object>()),
  indexClient: index,
}));
const plan = (id: string, title: string) => ({
  id,
  title,
  app: 'liveplanner',
  kind: 'plan',
  access: 'edit',
  sharedVia: null,
  teamId: null,
  ownerId: 'user_sam',
  createdAt: 1,
  savedAt: 1,
  updatedAt: 1,
  openedAt: 1,
  folderId: null,
});
const BOARDS = [
  { id: 'b1', name: 'To Do', columns: ['New', 'Done'] },
  { id: 'b2', name: 'Later', columns: ['Waiting', 'Ready'] },
];
beforeEach(() => {
  index.listItems.mockReset().mockResolvedValue({ items: [plan('pl1', 'Our Plan')], cursor: null });
  index.automationTarget.mockReset().mockResolvedValue({ boards: BOARDS });
  index.newPlanForSend.mockReset();
});
afterEach(cleanup);

const said: (Where | null)[] = [];
function Field({ start = null }: { start?: Where | null }) {
  const [value, setValue] = useState(start);
  const [board, setBoard] = useState(start !== null && start !== 'file');
  return (
    <ActionsTo
      value={value}
      board={board}
      wrong={undefined}
      onBoard={setBoard}
      onChange={(next) => {
        said.push(next);
        setValue(next);
      }}
    />
  );
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

it('goes to the Inbox unless told to stay in the file', () => {
  onScreen(<Field />);
  expect(screen.getByText(/Inbox of whoever it is assigned to/)).toBeTruthy();
  press('Stay in This File');
  expect(said.at(-1)).toBe('file');
  expect(screen.getByText(/They go to nobody’s Inbox/)).toBeTruthy();
  press('A Plan Board');
  expect(said.at(-1)).toBeNull();
  press('My Inbox');
  expect(said.at(-1)).toBeNull();
});

it('picks a plan, starting on its first board and column', async () => {
  onScreen(<Field />);
  press('A Plan Board');
  fireEvent.click(await screen.findByRole('button', { name: /Our Plan/ }));
  await waitFor(() => expect(said.at(-1)).toEqual({ planId: 'pl1', board: 'b1', column: 'New' }));
  fireEvent.change(screen.getByLabelText('Column'), { target: { value: 'Done' } });
  expect(said.at(-1)).toEqual({ planId: 'pl1', board: 'b1', column: 'Done' });
  fireEvent.change(screen.getByLabelText('Board'), { target: { value: 'b2' } });
  expect(said.at(-1)).toEqual({ planId: 'pl1', board: 'b2', column: 'Waiting' });
});

it('keeps the board and column already chosen', async () => {
  onScreen(<Field start={{ planId: 'pl1', board: 'b2', column: 'Ready' }} />);
  expect((await screen.findByLabelText<HTMLSelectElement>('Column')).value).toBe('Ready');
});

it('says when a plan has no board, or can’t be edited', async () => {
  index.automationTarget.mockResolvedValue({ boards: [] });
  onScreen(<Field start={{ planId: 'pl1', board: 'b1', column: 'New' }} />);
  expect(await screen.findByText(/That plan has no board/)).toBeTruthy();
  cleanup();
  index.automationTarget.mockRejectedValue(new Error('403'));
  onScreen(<Field start={{ planId: 'pl1', board: 'b1', column: 'New' }} />);
  expect(await screen.findByText(/can’t be opened for editing/)).toBeTruthy();
});

it('makes a plan named for the person, again after a failure', async () => {
  index.newPlanForSend
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ item: plan('pl2', 'Actions with Priya') });
  onScreen(<Field />);
  press('A Plan Board');
  const make = async () => {
    fireEvent.click(await screen.findByRole('button', { name: 'New Plan' }));
    press('Make');
  };
  await make();
  expect(await screen.findByText(/didn’t get made/)).toBeTruthy();
  await make();
  await waitFor(() => expect(said.at(-1)).toMatchObject({ planId: 'pl2', board: 'b1' }));
  expect(index.newPlanForSend.mock.calls.map(([name]) => name as string)).toEqual([
    'Actions with Priya',
    'Actions with Priya',
  ]);
});

it('offers someone kept only here neither', () => {
  onScreen(<Field />, { offline: true });
  expect(screen.getByText(/They stay in this browser/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'A Plan Board' })).toBeNull();
});

it.each([
  [null, false, /go to the Inbox/],
  ['file', false, /stay in this file/],
  [{ planId: 'pl1', board: 'b1', column: 'New' }, false, /cards on a plan board/],
  [null, true, /stay in this browser/],
] as const)('says where they go: %j, offline %s', (actionsTo, offline, words) => {
  onScreen(<WhereTheyGo />, { offline, file: { details: { ...newDetails(), actionsTo } } });
  expect(screen.getByText(words)).toBeTruthy();
});
