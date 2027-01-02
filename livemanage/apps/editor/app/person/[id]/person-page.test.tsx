// @vitest-environment jsdom
import { newDetails, type Level } from '@livemanage/people';
import { keptPerson, MemoryPerson } from '@livemanage/person-file';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmProvider } from '@liveworkspace/workbench/hooks/ui/useConfirm';
import { ToastProvider } from '@/hooks/ui/useToast';
import { FULL, ME, wide } from '@/test/on-screen';
import Page from './person-page';

type Account = { accountUserId: string | null; accountDisplayName: string; authLoaded: boolean };
const net = vi.hoisted(() => ({
  ask: vi.fn(),
  openLink: vi.fn(),
  kept: vi.fn(async () => false),
  index: {
    getItem: vi.fn(async () => ({ item: { trashedAt: null } })),
    lookupItems: vi.fn(async () => ({ items: [] })),
    listShares: vi.fn(async () => ({ shares: [] })),
    listItems: vi.fn(async () => ({ items: [], cursor: null })),
    restoreItem: vi.fn(async () => {}),
  } as Record<string, unknown>,
}));
const SAM: Account = {
  accountUserId: 'user_sam',
  accountDisplayName: 'Sam Okafor',
  authLoaded: true,
};
let account = SAM;
vi.mock('@/hooks/persistence/useAccountBootstrap', () => ({
  useAccountBootstrap: () => account,
}));
vi.mock('@/lib/person/client', async (real) => ({
  ...(await real<object>()),
  askPerson: net.ask,
  openLink: net.openLink,
}));
vi.mock('@/lib/offline/kept', async (real) => ({
  ...(await real<object>()),
  isKeptHere: net.kept,
}));
vi.mock('@liveworkspace/workbench/lib/index-client', async (real) => ({
  ...(await real<object>()),
  indexClient: net.index,
}));
// The shared frame's own parts have suites of their own; this page only places them.
vi.mock('@/components/automations/PersonAutomations', () => ({
  PersonAutomations: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/hooks/persistence/useGuestReady', () => ({ useGuestReady: () => true }));
vi.mock('@liveworkspace/workbench/components/chrome/AuthControls', () => ({
  AuthControls: () => null,
}));
vi.mock('@liveworkspace/workbench/components/chrome/phone-apps/ExplorerMenuButtons', () => ({
  ExplorerMenuButtons: () => null,
}));
vi.mock('@liveworkspace/workbench/components/chrome/useEditorInbox', () => ({
  useEditorInbox: () => ({ count: 120, label: (name: string) => name }),
}));
vi.mock('@liveworkspace/workbench/hooks/persistence/useItemShareState', () => ({
  useItemShareState: () => {},
}));

const person = (level: Level = 'owner') => ({
  ok: true,
  body: new MemoryPerson(
    keptPerson(
      { id: 'p1', ownerId: ME.id },
      {
        name: 'Priya Nair',
        details: newDetails(),
        records: [],
        reviews: [],
        reminders: [],
        files: [],
        ...FULL,
      },
      1,
    ),
  ).personFor(ME, level),
});
const refused = (status: number, error = 'x') => ({ ok: false, status, body: { error } });
const show = (path: string) => {
  window.history.replaceState(null, '', path);
  return render(
    <ToastProvider>
      <ConfirmProvider>
        <Page />
      </ConfirmProvider>
    </ToastProvider>,
  );
};
beforeEach(() => {
  // jsdom has neither.
  Element.prototype.scrollIntoView = () => {};
  Element.prototype.scrollTo = () => {};
  wide(1300);
  localStorage.clear();
  account = SAM;
  net.ask.mockReset().mockResolvedValue(person());
  net.openLink.mockReset();
  net.kept.mockReset().mockResolvedValue(false);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('opening someone', () => {
  it('shows their Timeline, and keeps the view in the address', async () => {
    show('/person/p1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Priya Nair' })).toBeTruthy();
    expect(document.title).toBe('Priya Nair | livemanage');
    const views = screen.getByRole('navigation', { name: 'Views' });
    fireEvent.click(within(views).getByRole('link', { name: 'Year' }));
    await waitFor(() => expect(window.location.hash).toBe('#v=year'));
    expect(within(views).getByRole('link', { name: 'Year' }).getAttribute('aria-current')).toBe(
      'page',
    );
  });

  it('opens the record a link names, once', async () => {
    show('/person/p1#r=m1');
    expect(await screen.findByRole('dialog', { name: 'Edit Meeting' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // It leaves the address, so the same link opens it again.
    expect(window.location.hash).toBe('');
    act(() => {
      window.history.pushState(null, '', '/person/p1#r=m1');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    expect(await screen.findByRole('dialog', { name: 'Edit Meeting' })).toBeTruthy();
  });

  it('keeps a review that could not be saved until its writer says to leave it', async () => {
    const REVIEW = {
      id: 'v1',
      status: 'draft' as const,
      scale: null,
      version: 1,
      content: {
        title: 'Half Year',
        start: '2026-04-06',
        end: '2026-10-05',
        rating: null,
        strengths: '',
        improve: '',
        goals: '',
        summary: '',
        pinned: [],
      },
    };
    net.ask.mockImplementation(async (_id: string, _as: object, method: string) => {
      const read = person();
      return method === 'GET'
        ? { ...read, body: { ...read.body, reviews: [REVIEW] } }
        : { ok: false, status: 0, body: {} };
    });
    show('/person/p1#v=performance');
    // Whether the page holds what's written, as the refusal is first drawn: a click can land that soon.
    let held: boolean | undefined;
    const drawn = new MutationObserver(() => {
      if (held !== undefined || !screen.queryByText('Try Again')) return;
      const leave = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(leave);
      held = leave.defaultPrevented;
    });
    drawn.observe(document.body, { subtree: true, childList: true });
    fireEvent.change(await screen.findByLabelText('Strengths'), { target: { value: 'Calm' } });
    await screen.findByRole('button', { name: 'Try Again' }, { timeout: 3000 });
    drawn.disconnect();
    expect(held).toBe(true);
    const views = screen.getByRole('navigation', { name: 'Views' });
    fireEvent.click(within(views).getByRole('link', { name: 'Year' }));
    const asks = await screen.findByRole('dialog', { name: 'Close Without Saving?' });
    fireEvent.click(within(asks).getByRole('button', { name: 'Cancel' }));
    expect(screen.getByLabelText<HTMLTextAreaElement>('Strengths').value).toBe('Calm');
    expect(window.location.hash).toBe('#v=performance');
  });

  it.each<[Level, boolean]>([
    ['owner', true],
    ['edit', false],
    ['participate', false],
    ['view', false],
  ])('%s is offered Share: %s', async (level, share) => {
    net.ask.mockResolvedValue(person(level));
    show('/person/p1');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('button', { name: /^Share/ }) !== null).toBe(share);
  });
});

describe('when they can’t be shown', () => {
  it.each([
    [404, /./],
    [410, /deleted/],
    [423, /./],
    [500, /Didn’t Load/],
  ])('%i shows nothing about them', async (status, says) => {
    net.ask.mockResolvedValue(refused(status));
    const { baseElement } = show('/person/p1');
    await screen.findByRole('heading');
    expect(baseElement.textContent).toMatch(says);
    expect(baseElement.textContent).not.toContain('Priya');
    expect(document.title).not.toBe('Priya Nair | livemanage');
  });

  it('asks for the password a link needs, and says when it is wrong', async () => {
    net.openLink.mockResolvedValue(refused(401, 'password_required'));
    show('/person/shared?s=abc');
    const box = await screen.findByLabelText(/password/i, { selector: 'input' });
    fireEvent.change(box, { target: { value: 'guess' } });
    fireEvent.submit(box.closest('form')!);
    await waitFor(() =>
      expect(net.openLink).toHaveBeenLastCalledWith(
        expect.objectContaining({ shareCode: 'abc', password: 'guess' }),
      ),
    );
  });

  it('sends the password it was given last time, and forgets one that no longer works', async () => {
    localStorage.setItem('livemanage:share-password:abc', 'old');
    net.openLink.mockResolvedValue(refused(401, 'password_invalid'));
    show('/person/shared?s=abc');
    await screen.findByLabelText(/password/i, { selector: 'input' });
    expect(net.openLink).toHaveBeenCalledWith(expect.objectContaining({ password: 'old' }));
    expect(localStorage.getItem('livemanage:share-password:abc')).toBeFalsy();
  });

  it('says a dead link is one', async () => {
    net.openLink.mockResolvedValue(refused(404));
    show('/person/shared?s=abc');
    expect(await screen.findByRole('heading')).toBeTruthy();
    expect(net.ask).not.toHaveBeenCalled();
  });

  it('asks the server nothing for a visitor who is signed out', async () => {
    account = { ...SAM, accountUserId: null };
    vi.spyOn(console, 'error').mockImplementation(() => {});
    show('/person/p1');
    expect(await screen.findByRole('status', { name: 'Opening' })).toBeTruthy();
    await new Promise((done) => setTimeout(done, 20));
    expect(net.ask).not.toHaveBeenCalled();
  });

  it('opens someone kept here for that same visitor', async () => {
    account = { ...SAM, accountUserId: null };
    net.kept.mockResolvedValue(true);
    show('/person/p1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Priya Nair' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Inbox/ })).toBeNull();
  });
});
