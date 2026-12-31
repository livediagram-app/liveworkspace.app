// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DRIVE_SLOW_STEP_MS } from '@/lib/drive/progress';
import { DriveConnectPage } from './DriveConnectPage';

// /drive/connect's wait screen (liveworkspace/docs/specs/005-drive/drive.md "The wait screens"): the secure link
// running, then Google opening once the state answers; slow after 8 s with a way back; a failure with Try again.
const ORIGIN = 'https://lw.test';
const CARD = `${ORIGIN}/explorer/people?tab=people&at=drive`;
const SPACE = { teamId: 'my_user_ada', folderName: 'My Work (liveworkspace)' };
const WELCOME = `${ORIGIN}/welcome?step=connect`;

const session = vi.hoisted(() => ({ state: 'in' as 'in' | 'out' | 'checking' }));
vi.mock('@/lib/session', async (actual) => ({
  ...(await actual<typeof import('@/lib/session')>()),
  useSession: () =>
    session.state === 'in'
      ? { state: 'in', name: 'Ada', fullName: 'Ada Lovelace', colour: null, picture: null }
      : { state: session.state },
}));
vi.mock('@/lib/explorer/page-app', async (actual) => ({
  ...(await actual<typeof import('@/lib/explorer/page-app')>()),
  workspaceOrigin: () => 'https://lw.test',
}));
const state = vi.hoisted(() => vi.fn());
vi.mock('@/lib/drive/client', async (actual) => ({
  ...(await actual<typeof import('@/lib/drive/client')>()),
  driveClient: { state },
}));

let root: Root;
let host: HTMLDivElement;
let assign: ReturnType<typeof vi.fn>;
let replace: ReturnType<typeof vi.fn>;

beforeEach(() => {
  session.state = 'in';
  state.mockReset();
  sessionStorage.clear();
  assign = vi.fn();
  replace = vi.fn();
  const real = window.location;
  const live = Object.create(null) as Location;
  for (const key of ['href', 'origin', 'host', 'pathname', 'search', 'hash'] as const)
    Object.defineProperty(live, key, { get: () => real[key] });
  Object.defineProperty(live, 'assign', { get: () => assign });
  Object.defineProperty(live, 'replace', { get: () => replace });
  vi.spyOn(window, 'location', 'get').mockReturnValue(live);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  vi.useRealTimers();
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
});

async function openFrom(returnTo: string) {
  window.history.replaceState(
    null,
    '',
    `/drive/connect?return=${encodeURIComponent(returnTo)}&team=${SPACE.teamId}&folder=${encodeURIComponent(SPACE.folderName)}`,
  );
  await act(async () => root.render(<DriveConnectPage />));
  await act(async () => {});
}

const checklist = () =>
  [...document.querySelectorAll('li[data-step-state]')].map(
    (li) =>
      `${li.querySelector('[data-step-name]')?.getAttribute('data-step-name')}: ${li.getAttribute('data-step-state')}`,
  );
const screen = () => document.querySelector('[data-drive-page]');
const control = (name: string) =>
  [...document.querySelectorAll('a, button')].find((el) => el.textContent === name);

describe('DriveConnectPage, the wait screen', () => {
  it('runs the secure link first, with every later step to come', async () => {
    state.mockReturnValueOnce(new Promise(() => {}));
    await openFrom(CARD);
    expect(state).toHaveBeenCalledWith(CARD, SPACE);
    expect(screen()?.getAttribute('data-drive-page')).toBe('wait-connect');
    expect(checklist()).toEqual([
      'Get a secure link to Google: now',
      'Choose your account and allow access: next',
      'Save the connection: next',
      'Back to the space: next',
    ]);
    expect(document.querySelector('h1')?.textContent).toBe('Connecting Google Drive');
    expect(document.querySelector('[data-drive-page] [role="status"]')?.textContent).toBe(
      'Getting a secure link to Google.',
    );
    expect(document.querySelectorAll('[data-disc="next"]')).toHaveLength(2);
  });

  it('ticks the link and runs Google once the state answers, leaving for Google', async () => {
    state.mockResolvedValueOnce({
      ok: true,
      data: { state: 's1', authUrl: 'https://accounts.google.com/o/oauth2/auth?x=1' },
    });
    await openFrom(WELCOME);
    expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2/auth?x=1');
    expect(checklist()).toEqual([
      'Get a secure link to Google: done',
      'Choose your account and allow access: now',
      'Save the connection: next',
      'Back to the welcome: next',
    ]);
    expect(document.querySelector('[data-drive-page] [role="status"]')?.textContent).toContain(
      'Opening Google',
    );
  });

  it('says a slow link after 8 s, with Back to where it started', async () => {
    vi.useFakeTimers();
    state.mockReturnValueOnce(new Promise(() => {}));
    await openFrom(CARD);
    expect(control('Back')).toBeUndefined();
    await act(async () => vi.advanceTimersByTime(DRIVE_SLOW_STEP_MS));
    expect(screen()?.getAttribute('data-drive-status')).toBe('slow');
    expect(checklist()[0]).toBe('Get a secure link to Google: slow');
    expect(document.querySelector('[data-drive-page] [role="status"]')?.textContent).toContain(
      'taking longer than usual',
    );
    expect(control('Back')?.getAttribute('href')).toBe(CARD);
  });

  it('marks the link failed with Try again, which starts it over', async () => {
    state.mockResolvedValueOnce({ ok: false, status: 0, error: 'offline' });
    await openFrom(CARD);
    expect(checklist()[0]).toBe('Get a secure link to Google: fail');
    expect(document.querySelector('h1')?.textContent).toBe('Google Drive couldn’t be connected');
    expect(control('Back')?.getAttribute('href')).toBe(CARD);
    state.mockReturnValueOnce(new Promise(() => {}));
    await act(async () => (control('Try again') as HTMLButtonElement).click());
    expect(state).toHaveBeenCalledTimes(2);
    expect(checklist()[0]).toBe('Get a secure link to Google: now');
  });

  it('asks someone signed out to sign in first, with no wait screen', async () => {
    session.state = 'out';
    await openFrom(CARD);
    expect(screen()?.getAttribute('data-drive-page')).toBe('sign-in');
    expect(state).not.toHaveBeenCalled();
  });

  // Work Tracker 2069: My Work's sync is Pro's too, said as any space's is.
  it('says it comes with Pro, with the way back to where it started, never leaving for Google', async () => {
    state.mockResolvedValueOnce({ ok: false, status: 403, error: 'team_needs_pro' });
    await openFrom(WELCOME);
    expect(document.body.textContent).toContain('Google Drive sync comes with Pro');
    expect(control('Back to the welcome')?.getAttribute('href')).toBe(WELCOME);
    expect(assign).not.toHaveBeenCalled();
  });

  it('goes to My Work’s Google Drive card from an address that names no space', async () => {
    window.history.replaceState(null, '', `/drive/connect?return=${encodeURIComponent(CARD)}`);
    await act(async () => root.render(<DriveConnectPage />));
    expect(replace).toHaveBeenCalledWith(`${ORIGIN}/explorer/people?at=drive`);
    expect(state).not.toHaveBeenCalled();
  });
});

// A team's Connect (drive.md "The space's card"): the space and its folder go with the state; the last step is the space;
// a second admin, or someone no longer an admin, is told why and sent back to the space, with no Try again.
describe('DriveConnectPage, a team’s Connect', () => {
  const TEAM_PAGE = `${ORIGIN}/explorer/team?id=t1&tab=people&at=drive`;
  async function openTeam() {
    window.history.replaceState(
      null,
      '',
      `/drive/connect?return=${encodeURIComponent(TEAM_PAGE)}&team=t1&folder=${encodeURIComponent('Design (liveworkspace)')}`,
    );
    await act(async () => root.render(<DriveConnectPage />));
    await act(async () => {});
  }

  it('asks the state for the team and its folder, and names the team as the way back', async () => {
    state.mockReturnValueOnce(new Promise(() => {}));
    await openTeam();
    expect(state).toHaveBeenCalledWith(TEAM_PAGE, {
      teamId: 't1',
      folderName: 'Design (liveworkspace)',
    });
    expect(checklist().at(-1)).toBe('Back to the space: next');
  });

  it('says another admin set it up first, with the way back to the team', async () => {
    state.mockResolvedValueOnce({ ok: false, status: 409, error: 'team_already_connected' });
    await openTeam();
    expect(document.body.textContent).toContain('Google Drive is already set up for this space');
    expect(control('Back to the space')?.getAttribute('href')).toBe(TEAM_PAGE);
    expect(control('Try again')).toBeUndefined();
    expect(assign).not.toHaveBeenCalled();
  });

  it('says only admins can, to someone no longer one', async () => {
    state.mockResolvedValueOnce({ ok: false, status: 403, error: 'not_team_admin' });
    await openTeam();
    expect(document.body.textContent).toContain('Only the space’s admins can do this');
  });

  // Work Tracker 1973: a team's sync is Pro's.
  it('says it comes with Pro, never leaving for Google, with the way back to the team', async () => {
    state.mockResolvedValueOnce({ ok: false, status: 403, error: 'team_needs_pro' });
    await openTeam();
    expect(document.body.textContent).toContain('Google Drive sync comes with Pro');
    expect(document.body.textContent).toContain('This space is on Free.');
    expect(control('Back to the space')?.getAttribute('href')).toBe(TEAM_PAGE);
    expect(control('Try again')).toBeUndefined();
    expect(assign).not.toHaveBeenCalled();
  });

  it('offers Try again for any other failure', async () => {
    state.mockResolvedValueOnce({ ok: false, status: 503, error: 'team_unavailable' });
    await openTeam();
    expect(control('Try again')).toBeTruthy();
  });
});
