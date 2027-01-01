// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { FULL, onScreen } from '@/test/on-screen';
import { usePersonPage } from './context';
import { useDeleteRecord } from './useDeleteRecord';

afterEach(cleanup);
function Deletes() {
  const { person } = usePersonPage();
  const remove = useDeleteRecord();
  return person.records.map((row) => (
    <button key={row.id} type="button" onClick={() => remove(row)}>
      {row.id}
    </button>
  ));
}
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

it('deletes at once and puts back under the same id', async () => {
  const page = onScreen(<Deletes />, { file: FULL });
  const has = () => page.file().records.some((r) => r.id === 'n1');
  press('n1');
  await waitFor(() => expect(has()).toBe(false));
  fireEvent.click(await screen.findByRole('button', { name: /^Undo/ }));
  await waitFor(() => expect(has()).toBe(true));
  expect(page.opened).toEqual([]);
});

it('asks first about what could not come back whole, and never about performance', async () => {
  const page = onScreen(<Deletes />, { file: FULL });
  press('c2');
  expect(page.opened).toEqual([{ kind: 'delete-record', id: 'c2' }]);
  press('p2');
  await waitFor(() => expect(page.file().records.some((r) => r.id === 'p2')).toBe(false));
  expect(page.opened).toHaveLength(1);
});

it('goes by the name a record carries once it has been offline', async () => {
  const records = FULL.records!.map((r) =>
    r.id === 'n1' ? { ...r, addedBy: { name: 'Priya Nair', agent: null } } : r,
  );
  const page = onScreen(<Deletes />, { file: { ...FULL, records }, synced: true });
  press('n1');
  expect(page.opened).toEqual([{ kind: 'delete-record', id: 'n1' }]);
  cleanup();

  const theirs = onScreen(<Deletes />, { file: FULL, synced: true });
  press('n1');
  await waitFor(() => expect(theirs.file().records.some((r) => r.id === 'n1')).toBe(false));
  expect(theirs.opened).toEqual([]);
});
