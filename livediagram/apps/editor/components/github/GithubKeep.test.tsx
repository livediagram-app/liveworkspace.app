// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GithubKeepView } from '@livediagram/api-schema';

// The badge and the panel of a diagram kept in GitHub (docs/specs/027-repositories/github-diagrams.md "In the editor",
// "Who sees and does what"): where it stands, the one thing to do next, and what each person may do.

const ctx = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/app/document/[id]/EditorContext', () => ({ useEditorContext: () => ctx.value }));
const api = vi.hoisted(() => ({ move: vi.fn(), start: vi.fn() }));
vi.mock('@/lib/api-client', () => ({ apiGithubMove: api.move, apiGithubStart: api.start }));
const toast = vi.hoisted(() => ({ info: vi.fn(), error: vi.fn() }));
vi.mock('@liveworkspace/ui/toast', () => ({ useToast: () => toast }));
vi.mock('@liveworkspace/workbench/components/primitives/PopoverOrSheet', () => ({
  PopoverOrSheet: ({
    name,
    children,
  }: {
    name: string;
    children: (sheet: boolean) => React.ReactNode;
  }) => (
    <div role="dialog" aria-label={name}>
      {children(false)}
    </div>
  ),
}));
vi.mock('@/components/primitives/HelpArticleLink', () => ({ HelpArticleLink: () => null }));

import { githubKeepOf, githubShut, resetGithubKeep, setGithubView } from '@/lib/github-keep-store';
import { GithubKeepBadge } from './GithubKeepBadge';
import { GithubKeepPanel } from './GithubKeepPanel';
import { askGithubPanel } from './github-panel-door';

const pull = {
  number: 12,
  title: 'Add Queue to Overview',
  url: 'https://github.com/acme/shop/pull/12',
  by: 'Sam Okafor',
  byYou: false,
  openedAt: Date.now() - 60_000,
};
const view = (over: Partial<GithubKeepView> = {}): GithubKeepView => ({
  state: 'locked',
  locking: false,
  repository: { name: 'acme/shop', url: 'https://github.com/acme/shop', private: true },
  branch: 'main',
  file: { path: 'docs/diagrams/shop.livediagram.json', url: 'https://github.com/acme/shop/blob/x' },
  changes: [],
  mayUnlock: true,
  login: 'ana-gh',
  ...over,
});
const mine = (over: Partial<GithubKeepView> = {}) =>
  view({
    state: 'editing',
    holder: { name: 'Ana Ruiz', since: Date.now(), you: true },
    unchanged: false,
    changes: [
      { tab: 'Overview', kind: 'changed', added: ['Queue'], removed: [], changed: [], total: 1 },
    ],
    ...over,
  });

const refresh = vi.fn(async () => {});
const startFollowing = vi.fn();
let unsaved = false;
const onClose = vi.fn();
const panel = (v: GithubKeepView) => {
  setGithubView('d1', v);
  return render(<GithubKeepPanel anchor={document.body} onClose={onClose} />);
};
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
  unsaved = false;
  ctx.value = {
    documentId: 'd1',
    documentName: 'Shop',
    selfParticipant: { id: 'ana' },
    accountUserId: 'ana',
    can: { comment: true },
    livePresence: [],
    followMe: { startFollowing },
    confirm: vi.fn(async () => true),
    hasUnsavedChanges: () => unsaved,
    refreshGithubKeep: refresh,
  };
});
afterEach(() => {
  cleanup();
  resetGithubKeep();
  vi.clearAllMocks();
});

describe('the badge', () => {
  it('draws nothing for a diagram no repository keeps', () => {
    const { container } = render(<GithubKeepBadge />);
    expect(container.innerHTML).toBe('');
  });
  it('says where it stands, and opens its panel', async () => {
    setGithubView('d1', view());
    render(<GithubKeepBadge />);
    const badge = screen.getByRole('button', { name: 'Locked. Kept in GitHub' });
    expect(badge.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(badge);
    expect(await screen.findByRole('dialog', { name: 'Kept in GitHub' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Locked. Kept in GitHub' }));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('on a phone is the glyph alone, still named', () => {
    setGithubView('d1', view({ state: 'review', pull }));
    render(<GithubKeepBadge phone />);
    expect(screen.getByRole('button', { name: 'In Review. Kept in GitHub' }).textContent).toBe('');
  });
  it('opens when asked from elsewhere, though the diagram loads later', async () => {
    render(<GithubKeepBadge />);
    act(() => askGithubPanel());
    act(() => setGithubView('d1', view()));
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });
});

describe('locked', () => {
  it('links its file and unlocks', async () => {
    api.move.mockResolvedValue({ ok: true, github: mine() });
    panel(view());
    expect(screen.getByRole('link', { name: /shop\.livediagram\.json/ }).getAttribute('href')).toBe(
      'https://github.com/acme/shop/blob/x',
    );
    press('Unlock to Edit');
    expect(await screen.findByText("You're Editing")).toBeTruthy();
    expect(api.move).toHaveBeenCalledWith('ana', 'd1', 'unlock', undefined);
    expect(githubShut(githubKeepOf('d1'))).toBe(false);
  });
  it('asks for the one sign-in to GitHub first', async () => {
    api.start.mockRejectedValue(new Error('no'));
    panel(view({ login: null }));
    expect(screen.getByText('Sign in to GitHub once.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Unlock to Edit' })).toBeNull();
    press('Continue with GitHub');
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(api.start).toHaveBeenCalledWith('ana', 'sign-in', '/document/d1');
  });
  it('tells someone who cannot push why, and checks again', async () => {
    api.move.mockResolvedValue({
      ok: false,
      error: 'github_no_push',
      message: 'no',
      login: 'ana-gh',
    });
    panel(view());
    press('Unlock to Edit');
    expect(await screen.findByText('Unlocking needs push access.')).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('ana-gh');
    expect(githubShut(githubKeepOf('d1'))).toBe(true);
    press('Check Again');
    await waitFor(() => expect(api.move).toHaveBeenCalledTimes(2));
  });
  it('says nothing was unlocked when GitHub does not answer, or livediagram does not', async () => {
    api.move.mockResolvedValueOnce({ ok: false, error: 'github_unavailable', message: 'x' });
    panel(view());
    press('Unlock to Edit');
    expect((await screen.findByRole('alert')).textContent).toContain('Nothing was unlocked.');
    api.move.mockRejectedValueOnce(new TypeError('offline'));
    press('Try Again');
    await waitFor(() =>
      expect(screen.getByRole('alert').textContent).toContain("livediagram didn't answer"),
    );
  });
  it('offers no unlock to a Viewer or a guest, nor a private repository its name', () => {
    ctx.value.can = { comment: false };
    panel(view({ mayUnlock: false, repository: undefined, file: undefined, branch: undefined }));
    expect(screen.queryByRole('button', { name: /Unlock/ })).toBeNull();
    expect(screen.getByText(/repository is private/)).toBeTruthy();
    expect(screen.getByText(/Only its editors can unlock it/).textContent).not.toContain('comment');
  });
});

describe('editing', () => {
  it('locks with a title worked out from the change, shut while it is sent', async () => {
    let answer!: (v: unknown) => void;
    api.move.mockReturnValue(new Promise((r) => (answer = r)));
    panel(mine());
    press('Lock and Open Pull Request…');
    const title = await screen.findByLabelText<HTMLInputElement>('Pull Request Title');
    expect(title.value).toBe('Add Queue to Overview');
    fireEvent.change(title, { target: { value: '  My queue ' } });
    press('Lock and Open Pull Request');
    await waitFor(() => expect(githubShut(githubKeepOf('d1'))).toBe(true));
    expect(api.move).toHaveBeenCalledWith('ana', 'd1', 'lock', 'My queue');
    await act(async () =>
      answer({ ok: true, github: view({ state: 'review', pull: { ...pull, byYou: true } }) }),
    );
    expect(screen.getByText('Waiting for Review')).toBeTruthy();
    expect(toast.info).not.toHaveBeenCalled();
  });
  it('cannot be sent with no title', async () => {
    panel(mine());
    press('Lock and Open Pull Request…');
    fireEvent.change(await screen.findByLabelText('Pull Request Title'), {
      target: { value: ' ' },
    });
    const send = screen.getByRole('button', { name: 'Lock and Open Pull Request' });
    expect((send as HTMLButtonElement).disabled).toBe(true);
  });
  it('waits for the last edit to be saved before it locks', async () => {
    api.move.mockResolvedValue({ ok: true, github: view() });
    panel(mine());
    press('Lock and Open Pull Request…');
    await screen.findByLabelText('Pull Request Title');
    unsaved = true;
    press('Lock and Open Pull Request');
    await new Promise((r) => setTimeout(r, 50));
    expect(api.move).not.toHaveBeenCalled();
    unsaved = false;
    await waitFor(() => expect(api.move).toHaveBeenCalled());
  });
  it('with nothing changed just locks, and says no pull request was opened', async () => {
    api.move.mockResolvedValue({ ok: true, github: view() });
    panel(mine({ unchanged: true, changes: [] }));
    press('Lock and Open Pull Request…');
    expect(await screen.findByText('Nothing Changed')).toBeTruthy();
    press('Lock');
    await waitFor(() =>
      expect(toast.info).toHaveBeenCalledWith(expect.stringContaining('no pull request')),
    );
  });
  it('updates the pull request already waiting', async () => {
    panel(mine({ pull }));
    press('Lock and Update #12…');
    expect(await screen.findByRole('button', { name: 'Lock and Update #12' })).toBeTruthy();
  });
  it('gives up once asked, and says so when it is refused', async () => {
    api.move.mockResolvedValue({ ok: false, error: 'github_refused', message: 'Too large.' });
    panel(mine());
    press('Give Up Editing');
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Too large.'));
    expect(onClose).toHaveBeenCalled();
    expect(api.move).toHaveBeenCalledWith('ana', 'd1', 'release', undefined);
  });
  it('keeps editing when the dialog is cancelled', async () => {
    ctx.value.confirm = vi.fn(async () => false);
    panel(mine());
    press('Give Up Editing');
    await act(async () => {});
    expect(api.move).not.toHaveBeenCalled();
  });
  it('warns that main changed too', () => {
    panel(mine({ main: { by: 'Sam', at: 1, ahead: true } }));
    expect(screen.getByText('Main changed too.')).toBeTruthy();
  });
});

describe('the rest', () => {
  it('names who is editing, and follows them only when one person here is them', () => {
    ctx.value.livePresence = [{ id: 'p2', name: 'Sam Okafor' }];
    const held = view({
      state: 'editing',
      holder: { name: 'Sam Okafor', since: Date.now(), you: false },
    });
    panel(held);
    expect(screen.getByText('Sam Is Editing')).toBeTruthy();
    press('Follow Sam');
    expect(startFollowing).toHaveBeenCalledWith('p2');
    cleanup();
    ctx.value.livePresence = [
      { id: 'p2', name: 'Sam Okafor' },
      { id: 'p3', name: 'Sam Okafor' },
    ];
    panel(held);
    expect(screen.queryByRole('button', { name: /Follow/ })).toBeNull();
  });
  it('links the pull request in review, and unlocks again', () => {
    panel(view({ state: 'review', pull }));
    expect(screen.getByRole('link', { name: 'View Pull Request' }).getAttribute('href')).toBe(
      pull.url,
    );
    expect(screen.getByRole('button', { name: 'Unlock to Edit Again' })).toBeTruthy();
    expect(screen.getByText(/the edited version/)).toBeTruthy();
  });
  it('shows a clash and where to settle it', () => {
    panel(view({ state: 'clash', pull, main: { by: 'Sam', at: null, ahead: true } }));
    expect(screen.getByText('Nothing was overwritten.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'View the Clash on GitHub' })).toBeTruthy();
  });
  it('says what is wrong with the file, and offers no unlock', () => {
    panel(
      view({
        state: 'file_problem',
        problem: {
          kind: 'not_json',
          line: 3,
          by: 'Sam',
          at: null,
          url: 'https://github.com/acme/shop/blob/x#L3',
        },
      }),
    );
    expect(screen.getByText("Line 3 isn't valid JSON.")).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Unlock/ })).toBeNull();
  });
  it('closes when the diagram stops being kept', () => {
    panel(view());
    act(() => setGithubView('d1', null));
    expect(onClose).toHaveBeenCalled();
  });
});
