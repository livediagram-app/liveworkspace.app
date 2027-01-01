// Where new files go, asked as one is made (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The default space").
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { MyTeams, TeamsHost } from '../data/teams';
import { askDefaultSpace } from '.';

/** A promise answered when the test says. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const mine: MyTeams = {
  teams: [
    { id: 'works', name: 'Works', memberCount: 3 },
    { id: 'spare', name: 'Spare', memberCount: 1 },
  ],
  invitations: [],
  noOwn: true,
  defaultSpace: { id: 'works', ask: true },
};
const hostOf = (over: Partial<TeamsHost> = {}) => ({
  myTeams: vi.fn<TeamsHost['myTeams']>(async () => mine),
  setDefaultSpace: vi.fn<NonNullable<TeamsHost['setDefaultSpace']>>(async () => ({
    ok: true,
    value: null,
  })),
  ...over,
});
const dialog = () => screen.findByRole('dialog', { name: 'Where Should New Files Go?' });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const asking = (host: ReturnType<typeof hostOf>) => {
  let answer!: Promise<boolean>;
  act(() => {
    answer = askDefaultSpace(host);
  });
  return answer;
};

describe('askDefaultSpace', () => {
  it('offers the one nobody else sees into first, and answers once it is saved', async () => {
    const host = hostOf();
    const answer = asking(host);
    // Whatever else is made meanwhile waits on the same question.
    expect(askDefaultSpace(host)).toBe(answer);
    await dialog();
    const spare = await screen.findByRole<HTMLInputElement>('radio', { name: /Spare/ });
    expect(spare.checked).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: /Works/ }));
    press('Use This Space');
    expect(await answer).toBe(true);
    expect(host.setDefaultSpace).toHaveBeenCalledWith('works');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('answers no when they cancel, or the host can’t set one', async () => {
    const answer = asking(hostOf());
    await dialog();
    press('Cancel');
    expect(await answer).toBe(false);
    expect(await askDefaultSpace({ myTeams: async () => mine })).toBe(false);
  });

  it('stays open to say why it couldn’t be saved, and sends My Work as their own', async () => {
    const host = hostOf({
      myTeams: vi.fn(async () => ({ teams: [], invitations: [] })),
      setDefaultSpace: vi
        .fn<NonNullable<TeamsHost['setDefaultSpace']>>()
        .mockResolvedValueOnce({ ok: false, error: 'no_own_space' })
        .mockResolvedValue({ ok: true, value: null }),
    });
    const answer = asking(host);
    await dialog();
    await screen.findByRole('radio', { name: /My Work/ });
    press('Use This Space');
    expect(
      await screen.findByText('You have no space of your own now. Choose another.'),
    ).toBeTruthy();
    press('Use This Space');
    expect(await answer).toBe(true);
    expect(host.setDefaultSpace).toHaveBeenCalledWith(null);
  });

  it('can be tried again when their spaces couldn’t be read', async () => {
    const host = hostOf({
      myTeams: vi
        .fn<TeamsHost['myTeams']>()
        .mockRejectedValueOnce(new Error('away'))
        .mockResolvedValue(mine),
    });
    const answer = asking(host);
    await dialog();
    press(await screen.findByRole('button', { name: 'Try Again' }).then(() => 'Try Again'));
    await screen.findByRole('radio', { name: /Works/ });
    press('Cancel');
    await waitFor(async () => expect(await answer).toBe(false));
  });
});

it('is answered no by Escape, and stays while it is being saved', async () => {
  const saving = deferred<{ ok: true; value: null }>();
  const host = hostOf({ setDefaultSpace: vi.fn(() => saving.promise) });
  const first = asking(host);
  fireEvent.keyDown(await dialog(), { key: 'Escape' });
  expect(await first).toBe(false);
  const second = asking(host);
  await screen.findByRole('radio', { name: /Works/ });
  press('Use This Space');
  await waitFor(() =>
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Cancel' }).disabled).toBe(true),
  );
  fireEvent.keyDown(await dialog(), { key: 'Escape' });
  expect(await dialog()).toBeTruthy();
  saving.resolve({ ok: true, value: null });
  expect(await second).toBe(true);
});

it('drops a read of their spaces that ends once it has closed', async () => {
  const reading = deferred<MyTeams>();
  const answer = asking(hostOf({ myTeams: vi.fn(() => reading.promise) }));
  await dialog();
  press('Cancel');
  expect(await answer).toBe(false);
  reading.reject(new DOMException('stopped', 'AbortError'));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});
