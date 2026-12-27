// @vitest-environment jsdom
// The people store's hooks as the editors build them, through the React Compiler (livediagram/docs/specs/
// 003-system-architecture/react-state-and-effects.md "The React Compiler"): a name or a picture arrives after the first
// render, and a read the compiler keeps on the store and the id alone never shows it.
import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createPeopleStore, type PeopleStore } from './usePeople';

const { usePersonName, usePersonPicture } =
  await vi.importActual<typeof import('./usePeople')>('./usePeople?compiled');

function Row({ store, id }: { store: PeopleStore; id: string }) {
  return (
    <p>
      {usePersonName(store, id) ?? 'unknown'}, {usePersonPicture(store, id) ?? 'no picture'}
    </p>
  );
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it('shows a name and a picture that arrive after the first render', async () => {
  const store = createPeopleStore({
    people: async (ids) => new Map(ids.map((id) => [id, { name: 'Ada', picture: 'https://p/1' }])),
  });
  render(<Row store={store} id="user_1" />);
  expect(screen.getByText('unknown, no picture')).toBeTruthy();
  await act(async () => {
    await vi.runAllTimersAsync();
  });
  expect(screen.getByText('Ada, https://p/1')).toBeTruthy();
});
