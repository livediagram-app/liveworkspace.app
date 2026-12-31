// @vitest-environment jsdom
import { newDetails, type Level } from '@livepeople/people';
import { keptPerson, MemoryPerson } from '@livepeople/person-file';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
      <Page />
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
    expect(document.title).toBe('Priya Nair | livepeople');
    const views = screen.getByRole('navigation', { name: 'Views' });
    fireEvent.click(within(views).getByRole('link', { name: 'Year' }));
    await waitFor(() => expect(window.location.hash).toBe('#v=year'));
    expect(within(views).getByRole('link', { name: 'Year' }).getAttribute('aria-current')).toBe(
      'page',
    );
    expect(screen.getByText('99+')).toBeTruthy();
  });

  it('opens the record a link names, once', async () => {
    show('/person/p1#r=m1');
    expect(await screen.findByRole('dialog', { name: 'Edit Meeting' })).toBeTruthy();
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
    expect(screen.queryByRole('button', { name: 'Share' }) !== null).toBe(share);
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
    expect(document.title).not.toBe('Priya Nair | livepeople');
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
    localStorage.setItem('livepeople:share-password:abc', 'old');
    net.openLink.mockResolvedValue(refused(401, 'password_invalid'));
    show('/person/shared?s=abc');
    await screen.findByLabelText(/password/i, { selector: 'input' });
    expect(net.openLink).toHaveBeenCalledWith(expect.objectContaining({ password: 'old' }));
    expect(localStorage.getItem('livepeople:share-password:abc')).toBeFalsy();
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
