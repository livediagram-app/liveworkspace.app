// @vitest-environment jsdom
import { newDetails } from '@livemanage/people';
import { IndexError } from '@liveworkspace/index-client';
import { cleanup, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FULL, onScreen } from '@/test/on-screen';
import { useSendActions } from './useSendActions';

const index = vi.hoisted(() => ({
  sendToPlan: vi.fn(),
  listSends: vi.fn(async () => ({ sends: [] })),
}));
vi.mock('@liveworkspace/workbench/lib/index-client', async (real) => ({
  ...(await real<object>()),
  indexClient: index,
}));
const BOARD = { planId: 'plan', board: 'b', column: 'To Do' };
const file = { ...FULL, details: { ...newDetails(), actionsTo: BOARD } };
function Sends() {
  useSendActions();
  return null;
}
beforeEach(() => void index.sendToPlan.mockReset().mockResolvedValue({ sends: [] }));
afterEach(cleanup);

it('sends each open action once, and marks it in the file', async () => {
  const page = onScreen(<Sends />, { file });
  const sentTo = () =>
    page
      .file()
      .records.flatMap(({ record }) => ('actions' in record ? (record.actions ?? []) : []))
      .map((a) => [a.text, a.sentTo ?? null]);
  await waitFor(() =>
    expect(sentTo()).toEqual(
      expect.arrayContaining([
        ['Find a project', 'plan'],
        ['Write a plan', 'plan'],
        ['Book the time off', null],
      ]),
    ),
  );
  expect(index.sendToPlan).toHaveBeenCalledTimes(1);
  expect(index.sendToPlan.mock.calls[0]![1]).toMatchObject({
    cards: [{ assignee: 'Sam Okafor' }, { assignee: 'Priya Nair' }],
  });
});

it('sends none for a file that keeps its actions, or to a reader', () => {
  onScreen(<Sends />, { file: { ...file, details: { ...file.details, actionsTo: 'file' } } });
  onScreen(<Sends />, { file, level: 'view' });
  onScreen(<Sends />, { file, offline: true });
  expect(index.sendToPlan).not.toHaveBeenCalled();
});

it('says so when the board refuses, and leaves them to be sent', async () => {
  index.sendToPlan.mockRejectedValue(new IndexError(403, 'forbidden', null));
  const page = onScreen(<Sends />, { file });
  expect(await screen.findByText(/Check it in Details/)).toBeTruthy();
  expect(page.asked).toEqual([]);
});
