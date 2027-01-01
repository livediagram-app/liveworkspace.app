// @vitest-environment jsdom
// Settings › Profile › Default Space (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The default space").
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { accountCategories } from '../../account-model';
import type { SettingsRequest } from '../../request';
import { AccountPanelsProvider } from '../host';
import { accountPanels } from '../lazy';
import { DefaultSpacePanel } from './DefaultSpacePanel';

afterEach(cleanup);

const own = { id: 'my_ada', name: 'Ada’s Space', memberCount: 1 };
function door(first: object = {}, put: () => unknown = () => ({ ok: true, data: {} })) {
  let list: Record<string, unknown> = {
    teams: [{ id: 'works', name: 'Works', memberCount: 2 }],
    own,
    defaultSpace: { id: null, ask: false },
    ...first,
  };
  let up = true;
  const request = vi.fn(async (path: string, method = 'GET', body?: unknown) => {
    if (method === 'GET')
      return up ? { ok: true, data: list } : { ok: false, status: 503, error: 'unavailable' };
    expect([path, method]).toEqual(['/default-space', 'PUT']);
    const answer = put() as { ok: boolean };
    if (answer.ok)
      list = { ...list, defaultSpace: { id: (body as { spaceId: string }).spaceId, ask: false } };
    return answer;
  });
  return { request, down: (is: boolean) => (up = !is) };
}
const open = (request: ReturnType<typeof door>['request']) =>
  render(
    <AccountPanelsProvider host={{ request: request as unknown as SettingsRequest }}>
      <DefaultSpacePanel />
    </AccountPanelsProvider>,
  );
const radio = (name: RegExp) => screen.findByRole<HTMLInputElement>('radio', { name });

describe('Default Space', () => {
  it('shows theirs, and saves another as it is picked', async () => {
    const { request } = door();
    open(request);
    expect((await radio(/Ada’s Space/)).checked).toBe(true);
    fireEvent.click(await radio(/Works/));
    expect((await radio(/Works/)).checked).toBe(true);
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('/default-space', 'PUT', { spaceId: 'works' }),
    );
    await waitFor(async () => expect((await radio(/Works/)).disabled).toBe(false));
    expect((await radio(/Works/)).checked).toBe(true);
  });

  it('sends their My Work, not converted yet, as their own', async () => {
    const { request } = door({ own: null, defaultSpace: { id: 'works', ask: false } });
    open(request);
    fireEvent.click(await radio(/My Work/));
    await waitFor(() =>
      expect(request).toHaveBeenCalledWith('/default-space', 'PUT', { spaceId: null }),
    );
  });

  it('puts a pick that couldn’t be saved back, and says why', async () => {
    const { request } = door({}, () => ({ ok: false, status: 404, error: 'not_found' }));
    open(request);
    fireEvent.click(await radio(/Works/));
    expect(await screen.findByText(/no longer there/)).toBeTruthy();
    expect((await radio(/Ada’s Space/)).checked).toBe(true);
  });

  it('says they are to choose again when they are out of the one they had', async () => {
    open(door({ noOwn: true, own: null, defaultSpace: { id: 'works', ask: true } }).request);
    expect(await screen.findByText(/no longer in the space new files went to/)).toBeTruthy();
    expect((await radio(/Works/)).checked).toBe(false);
  });

  it('can be tried again when the spaces couldn’t be read', async () => {
    const { request, down } = door();
    down(true);
    open(request);
    const again = await screen.findByRole('button', { name: 'Try Again' });
    down(false);
    fireEvent.click(again);
    expect(await radio(/Works/)).toBeTruthy();
  });
});

it('says so when the answer holds no spaces', async () => {
  open(door({ teams: undefined }).request);
  expect(await screen.findByText(/couldn’t be loaded/)).toBeTruthy();
});

it('is a row of Profile, under New Files, for a signed-in account', async () => {
  const { request } = door();
  const panels = accountPanels({ request: request as unknown as SettingsRequest });
  const rows = accountCategories({ all: {}, set: () => {}, ...panels }).flatMap(
    (category) => category.rows,
  );
  const row = rows.find((r) => r.key === 'defaultSpace');
  expect(row).toMatchObject({ label: 'Default Space', section: 'New Files' });
  render(<>{(row as { render: () => ReactNode }).render()}</>);
  expect(await radio(/Works/)).toBeTruthy();
});
