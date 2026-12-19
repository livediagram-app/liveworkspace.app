// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { withDriveOutcome, type DriveResult } from '@liveworkspace/drive/client';
import { defaultReturn, rememberConsent } from '@/lib/drive/pages';
import { DRIVE_SLOW_STEP_MS } from '@/lib/drive/progress';
import { DriveConnectedPage } from './DriveConnectedPage';

// /drive/connected, Google's way back (liveworkspace/docs/specs/005-drive/drive.md "Connecting"): a cancel goes back
// where the connect started, and a failure goes back to the welcome's Connect step, which says it there, or stops on
// this page from anywhere else (Work Tracker 1776).
const ORIGIN = 'https://lw.test';
const WELCOME = `${ORIGIN}/welcome?step=connect`;
const SETTINGS = `${ORIGIN}/explorer?settings=profile`;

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
const connect = vi.hoisted(() => vi.fn());
const confirmSwitch = vi.hoisted(() => vi.fn());
const cancelSwitch = vi.hoisted(() => vi.fn());
vi.mock('@/lib/drive/client', async (actual) => ({
  ...(await actual<typeof import('@/lib/drive/client')>()),
  driveClient: { connect, confirmSwitch, cancelSwitch },
}));

let root: Root;
let host: HTMLDivElement;
let replace: ReturnType<typeof vi.fn>;

beforeEach(() => {
  session.state = 'in';
  connect.mockReset();
  confirmSwitch.mockReset();
  cancelSwitch.mockReset();
  sessionStorage.clear();
  replace = vi.fn();
  const real = window.location;
  const live = Object.create(null) as Location;
  for (const key of ['href', 'origin', 'host', 'pathname', 'search', 'hash'] as const)
    Object.defineProperty(live, key, { get: () => real[key] });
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

/** Google's way back to this page, with the consent this tab started from `returnTo` (if any) remembered. */
async function openWith(search: string, returnTo?: string) {
  const state = new URLSearchParams(search).get('state');
  if (returnTo && state) rememberConsent(() => sessionStorage, state, returnTo);
  window.history.replaceState(null, '', `/drive/connected${search}`);
  await act(async () => root.render(<DriveConnectedPage />));
  // The redeem's answer, then the view it draws.
  await act(async () => {});
}

const answer = (result: DriveResult<unknown>) => connect.mockResolvedValueOnce(result);

describe('DriveConnectedPage, cancelled at Google', () => {
  it('goes back to the welcome’s Connect step, which says it wasn’t connected', async () => {
    await openWith('?error=access_denied&state=s-cancel-welcome', WELCOME);
    expect(replace).toHaveBeenCalledWith(withDriveOutcome(WELCOME, 'cancelled'));
    expect(new URL(replace.mock.calls[0]![0] as string).searchParams.get('drive')).toBe(
      'cancelled',
    );
    expect(connect).not.toHaveBeenCalled();
  });

  it('goes back once, when the session settles after the page opens', async () => {
    session.state = 'checking';
    await openWith('?error=access_denied&state=s-cancel-settling', WELCOME);
    session.state = 'in';
    await act(async () => root.render(<DriveConnectedPage />));
    expect(replace).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledWith(withDriveOutcome(WELCOME, 'cancelled'));
  });

  it('goes back to Settings when it started there', async () => {
    await openWith('?error=access_denied&state=s-cancel-settings', SETTINGS);
    expect(replace).toHaveBeenCalledWith(withDriveOutcome(SETTINGS, 'cancelled'));
  });

  it('needs no one signed in, and goes to the Explorer when no start was remembered', async () => {
    session.state = 'out';
    await openWith('?error=access_denied&state=s-unknown');
    expect(replace).toHaveBeenCalledWith(withDriveOutcome(defaultReturn(ORIGIN), 'cancelled'));
    expect(connect).not.toHaveBeenCalled();
  });
});

describe('DriveConnectedPage, a failed connect', () => {
  it('from the welcome goes back to its Connect step with drive=failed, never stopping here', async () => {
    answer({ ok: false, status: 502, error: 'failed' });
    await openWith('?code=c-welcome-refused&state=s-welcome-refused', WELCOME);
    expect(connect).toHaveBeenCalledWith('c-welcome-refused', 's-welcome-refused');
    expect(replace).toHaveBeenCalledWith(withDriveOutcome(WELCOME, 'failed'));
    expect(document.body.textContent).not.toContain('Google Drive couldn’t be connected');
  });

  it('from the welcome without lasting access goes back there too', async () => {
    answer({ ok: true, data: { outcome: 'no_refresh_token', returnTo: WELCOME } } as never);
    await openWith('?code=c-welcome-token&state=s-welcome-token', WELCOME);
    expect(replace).toHaveBeenCalledWith(withDriveOutcome(WELCOME, 'failed'));
  });

  it('from Settings stops here, says why, and links back to Cloud Sync', async () => {
    answer({ ok: false, status: 400, error: 'invalid_state' });
    await openWith('?code=c-settings-state&state=s-settings-state', SETTINGS);
    expect(replace).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Google Drive couldn’t be connected');
    expect(document.body.textContent).toContain('This connection wasn’t started here');
    const back = [...document.querySelectorAll('a')].find((a) =>
      a.textContent?.includes('Back to Cloud Sync'),
    );
    expect(back?.getAttribute('href')).toBe(SETTINGS);
  });

  it('offline, from Settings, says to check the connection', async () => {
    answer({ ok: false, status: 0, error: 'offline' });
    await openWith('?code=c-settings-offline&state=s-settings-offline', SETTINGS);
    expect(replace).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Couldn’t reach liveworkspace');
  });

  it('connected goes back where it started, saying so', async () => {
    answer({ ok: true, data: { outcome: 'connected', returnTo: WELCOME } } as never);
    await openWith('?code=c-welcome-ok&state=s-welcome-ok', WELCOME);
    expect(replace).toHaveBeenCalledWith(withDriveOutcome(WELCOME, 'connected'));
  });
});

/** Each step's name and state, as the checklist shows them. */
const checklist = () =>
  [...document.querySelectorAll('li[data-step-state]')].map(
    (li) =>
      `${li.querySelector('[data-step-name]')?.getAttribute('data-step-name')}: ${li.getAttribute('data-step-state')}`,
  );
const screen = () => document.querySelector('[data-drive-page]');
const linkNamed = (name: string) =>
  [...document.querySelectorAll('a, button')].find((el) => el.textContent === name);

describe('DriveConnectedPage, the wait screen (drive.md "The wait screens")', () => {
  it('shows the link and Google done and the save running while the code is redeemed', async () => {
    connect.mockReturnValueOnce(new Promise(() => {}));
    await openWith('?code=c-wait-save&state=s-wait-save', SETTINGS);
    expect(screen()?.getAttribute('data-drive-page')).toBe('wait-connect');
    expect(checklist()).toEqual([
      'Get a secure link to Google: done',
      'Choose your account and allow access: done',
      'Save the connection: now',
      'Back to Cloud Sync: next',
    ]);
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain(
      'Save the connection',
    );
    expect(document.querySelector('[data-drive-page] [role="status"]')?.textContent).toBe(
      'Saving the connection and checking which Google account it is.',
    );
    expect(document.querySelector('[data-disc="now"]')).not.toBeNull();
    expect(document.querySelector('[data-link="done"]')).not.toBeNull();
    expect(document.querySelector('[data-link="now"]')).not.toBeNull();
  });

  it('names the welcome as the last step when the connect started there', async () => {
    connect.mockReturnValueOnce(new Promise(() => {}));
    await openWith('?code=c-wait-welcome&state=s-wait-welcome', WELCOME);
    expect(checklist().at(-1)).toBe('Back to the welcome: next');
  });

  it('says a slow save after 8 s, with a way back to Cloud Sync and never Try again', async () => {
    vi.useFakeTimers();
    connect.mockReturnValueOnce(new Promise(() => {}));
    await openWith('?code=c-wait-slow&state=s-wait-slow', SETTINGS);
    await act(async () => vi.advanceTimersByTime(DRIVE_SLOW_STEP_MS - 1));
    expect(screen()?.getAttribute('data-drive-status')).toBe('run');
    expect(linkNamed('Back to Cloud Sync')).toBeUndefined();
    await act(async () => vi.advanceTimersByTime(1));
    expect(screen()?.getAttribute('data-drive-status')).toBe('slow');
    expect(checklist()[2]).toBe('Save the connection: slow');
    expect(document.querySelector('[aria-current="step"]')?.textContent).toContain(
      'Taking a while',
    );
    expect(document.querySelector('[data-drive-page] [role="status"]')?.textContent).toContain(
      'This is taking longer than usual',
    );
    expect(linkNamed('Back to Cloud Sync')?.getAttribute('href')).toBe(SETTINGS);
    expect(linkNamed('Try again')).toBeUndefined();
    expect(document.querySelector('[data-disc="slow"]')).not.toBeNull();
  });

  it('marks the save failed, says why, and stops moving', async () => {
    answer({ ok: false, status: 0, error: 'offline' });
    await openWith('?code=c-wait-fail&state=s-wait-fail', SETTINGS);
    expect(screen()?.getAttribute('data-drive-status')).toBe('fail');
    expect(checklist()[2]).toBe('Save the connection: fail');
    expect(document.querySelector('li[data-step-state="fail"]')?.textContent).toContain(
      'Didn’t work',
    );
    expect(document.querySelector('h1')?.textContent).toBe('Google Drive couldn’t be connected');
    expect(document.querySelector('[data-disc="fail"]')).not.toBeNull();
  });

  it('ticks every step and says it is connected as the page goes back', async () => {
    answer({ ok: true, data: { outcome: 'connected', returnTo: SETTINGS } } as never);
    await openWith('?code=c-wait-done&state=s-wait-done', SETTINGS);
    expect(replace).toHaveBeenCalledWith(withDriveOutcome(SETTINGS, 'connected'));
    expect(document.querySelector('h1')?.textContent).toBe('Google Drive is connected');
    expect(document.querySelector('[data-drive-page] [role="status"]')?.textContent).toContain(
      'where your first copy to Drive begins',
    );
    expect(checklist()).toEqual([
      'Get a secure link to Google: done',
      'Choose your account and allow access: done',
      'Save the connection: done',
      'Going back to Cloud Sync: leaving',
    ]);
  });

  it('keeps the save running under the Switch Google Account? dialog, never slow', async () => {
    vi.useFakeTimers();
    answer({
      ok: true,
      data: { outcome: 'switch_pending', returnTo: SETTINGS, until: Date.now() + 60_000 },
    } as never);
    await openWith('?code=c-wait-switch&state=s-wait-switch', SETTINGS);
    await act(async () => vi.advanceTimersByTime(DRIVE_SLOW_STEP_MS * 2));
    expect(document.querySelector('[role="dialog"], dialog')).not.toBeNull();
    expect(screen()?.getAttribute('data-drive-status')).toBe('run');
    expect(checklist()[2]).toBe('Save the connection: now');
  });

  it('shows the Google step running while a cancel goes back', async () => {
    session.state = 'checking';
    await openWith('?error=access_denied&state=s-wait-cancel', SETTINGS);
    expect(checklist()[1]).toBe('Choose your account and allow access: now');
  });
});

describe('DriveConnectedPage, the message cards', () => {
  it('says an address with nothing to redeem has nothing to connect', async () => {
    await openWith('?state=s-only');
    expect(screen()?.getAttribute('data-drive-page')).toBe('invalid');
    expect(connect).not.toHaveBeenCalled();
  });

  it('asks someone signed out to sign in before redeeming', async () => {
    session.state = 'out';
    await openWith('?code=c-signed-out&state=s-signed-out');
    expect(screen()?.getAttribute('data-drive-page')).toBe('sign-in');
    expect(connect).not.toHaveBeenCalled();
  });
});

describe('DriveConnectedPage, Switch Google Account? from the page', () => {
  const pendingSwitch = () =>
    answer({
      ok: true,
      data: { outcome: 'switch_pending', returnTo: SETTINGS, until: Date.now() + 60_000 },
    } as never);
  const press = async (name: string) => {
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent === name);
    expect(button).toBeDefined();
    await act(async () => button!.click());
  };

  it('Switch Account goes back to Cloud Sync as connected, every step ticked', async () => {
    pendingSwitch();
    confirmSwitch.mockResolvedValueOnce({ ok: true, data: {} });
    await openWith('?code=c-switch-yes&state=s-switch-yes', SETTINGS);
    await press('Switch Account');
    expect(confirmSwitch).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledWith(withDriveOutcome(SETTINGS, 'connected'));
    expect(document.querySelector('h1')?.textContent).toBe('Google Drive is connected');
    expect(checklist().at(-1)).toBe('Going back to Cloud Sync: leaving');
  });

  it('Keep Current Account goes back to Cloud Sync as it was, with no outcome', async () => {
    pendingSwitch();
    cancelSwitch.mockResolvedValueOnce({ ok: true, data: {} });
    await openWith('?code=c-switch-no&state=s-switch-no', SETTINGS);
    await press('Keep Current Account');
    expect(cancelSwitch).toHaveBeenCalledOnce();
    expect(confirmSwitch).not.toHaveBeenCalled();
    expect(replace).toHaveBeenCalledOnce();
    expect(replace).toHaveBeenCalledWith(SETTINGS);
  });
});

// A team's connect (drive.md "A team's mirror"): back to the team's page, its Google Drive card; a second admin's
// connect, or one by someone no longer an admin, says why there.
describe('DriveConnectedPage, a team’s connect', () => {
  const TEAM_PAGE = `${ORIGIN}/explorer/team?id=t1&tab=people&at=drive`;

  it('goes back to the team with connected, the last step naming the team', async () => {
    answer({ ok: true, data: { outcome: 'connected', returnTo: TEAM_PAGE } } as never);
    await openWith('?code=c-team&state=s-team', TEAM_PAGE);
    expect(replace).toHaveBeenCalledWith(withDriveOutcome(TEAM_PAGE, 'connected'));
    expect(document.body.textContent).toContain('Taking you back to the team');
    expect(document.body.textContent).toContain('Going back to the team');
  });

  it('says another admin connected it first, with the way back to the team', async () => {
    answer({ ok: false, status: 409, error: 'team_already_connected' });
    await openWith('?code=c-team-taken&state=s-team-taken', TEAM_PAGE);
    expect(replace).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain(
      'Another admin connected Google Drive for this team first',
    );
    const back = [...document.querySelectorAll('a')].find((a) =>
      a.textContent?.includes('Back to the team'),
    );
    expect(back?.getAttribute('href')).toBe(TEAM_PAGE);
  });

  it('says only admins can, and words other failures for the team’s page', async () => {
    answer({ ok: false, status: 403, error: 'not_team_admin' });
    await openWith('?code=c-team-admin&state=s-team-admin', TEAM_PAGE);
    expect(document.body.textContent).toContain('Only the team’s admins can connect Google Drive');
  });

  // Work Tracker 1973: the team dropped off Pro for Teams while its admin was at Google.
  it('says the team isn’t on Pro for Teams when the connect is refused for its plan', async () => {
    answer({ ok: false, status: 403, error: 'team_needs_pro' });
    await openWith('?code=c-team-pro&state=s-team-pro', TEAM_PAGE);
    expect(document.body.textContent).toContain('This team isn’t on Pro for Teams.');
  });

  it('names the team’s page in a plain failure', async () => {
    answer({ ok: true, data: { outcome: 'no_refresh_token', returnTo: TEAM_PAGE } } as never);
    await openWith('?code=c-team-token&state=s-team-token', TEAM_PAGE);
    expect(document.body.textContent).toContain('Connect again from the team’s page');
  });
});
