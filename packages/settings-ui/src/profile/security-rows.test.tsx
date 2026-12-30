// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SessionsRows, SignInMethodsRows, type AccountSecurity } from './SecurityRows';

// A read that fails once, then answers: a refused load offers Try Again, which reads again.
function flaky<T>(answer: T) {
  let calls = 0;
  return vi.fn(async () => (calls++ === 0 ? null : answer));
}

function security(overrides: Partial<AccountSecurity>): AccountSecurity {
  return {
    sessions: vi.fn(async () => []),
    revokeSession: vi.fn(async () => true),
    revokeOtherSessions: vi.fn(async () => true),
    signInMethods: vi.fn(async () => ({ google: 'available' as const, github: 'off' as const })),
    connectGoogle: vi.fn(async () => true),
    connectGitHub: vi.fn(async () => true),
    ...overrides,
  };
}

describe('Sign-in and Security load errors', () => {
  it('Where You’re Signed In offers Try Again when the sessions can’t be read', async () => {
    const sessions = flaky([
      {
        id: 'mine',
        token: 't',
        current: true,
        userAgent: 'Mozilla/5.0 (Windows NT 10.0) Edg/120.0',
        createdAt: '2026-10-20T10:00:00Z',
        updatedAt: '2026-10-24T10:00:00Z',
      },
    ]);
    render(<SessionsRows security={security({ sessions })} />);
    expect(await screen.findByText(/Couldn’t load your sessions/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    expect(await screen.findByText('Edge on Windows')).toBeTruthy();
    expect(sessions).toHaveBeenCalledTimes(2);
  });

  it('Sign-in Methods offers Try Again when the methods can’t be read', async () => {
    const signInMethods = flaky({ google: 'available' as const, github: 'available' as const });
    render(<SignInMethodsRows security={security({ signInMethods })} />);
    // Said once, for the section, though both rows wait on it.
    expect(await screen.findAllByRole('alert')).toHaveLength(1);
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Connect GitHub' }).disabled).toBe(
      true,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try Again' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Connect Google' }).disabled).toBe(
      false,
    );
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Connect GitHub' }).disabled).toBe(
      false,
    );
    expect(signInMethods).toHaveBeenCalledTimes(2);
  });
});

describe('Where You’re Signed In by keyboard', () => {
  const session = (id: string, current: boolean, ua: string) => ({
    id,
    token: `t-${id}`,
    current,
    userAgent: ua,
    createdAt: '2026-10-20T10:00:00Z',
    updatedAt: '2026-10-24T10:00:00Z',
  });
  const all = [
    session('mine', true, 'Mozilla/5.0 (Macintosh) Chrome/120.0 Safari/537.36'),
    session('a', false, 'Mozilla/5.0 (Windows NT 10.0) Edg/120.0'),
    session('b', false, 'Mozilla/5.0 (X11; Linux x86_64) Firefox/120.0'),
  ];

  it('keeps focus in the dialog as a signed-out session’s row goes', async () => {
    let left = all;
    const sessions = vi.fn(async () => left);
    const revokeSession = vi.fn(async (token: string) => {
      left = left.filter((s) => s.token !== token);
      return true;
    });
    const revokeOtherSessions = vi.fn(async () => {
      left = left.filter((s) => s.current);
      return true;
    });
    render(
      <div role="dialog" tabIndex={-1} aria-label="Settings">
        <SessionsRows security={security({ sessions, revokeSession, revokeOtherSessions })} />
      </div>,
    );
    const first = await screen.findByRole('button', { name: 'Sign out of Edge on Windows' });
    first.focus();
    fireEvent.click(first);
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Sign out of Edge on Windows' })).toBeNull(),
    );
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole('button', { name: 'Sign out of Firefox on Linux' }),
      ),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Sign Out Others' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /Sign Out Others/ })).toBeNull(),
    );
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('dialog')));
  });
});

describe('Sign-in and Security over a host without every route', () => {
  const other = {
    id: 'other',
    token: 'other',
    current: false,
    userAgent: 'Mozilla/5.0 (Macintosh; Mac OS X) Firefox/120.0',
    createdAt: '2026-10-20T10:00:00Z',
    updatedAt: '2026-10-24T10:00:00Z',
  };

  it('has no Sign Out Others where the host can’t sign out the others at once', async () => {
    const host = security({ sessions: vi.fn(async () => [other]) });
    delete host.revokeOtherSessions;
    render(<SessionsRows security={host} />);
    expect(await screen.findByText('Firefox on macOS')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Sign Out Others' })).toBeNull();
  });

  it('says why Google wasn’t connected when the browser comes back refused, once', async () => {
    window.history.replaceState(
      null,
      '',
      '/document/d1?settings=account%3Aaccount&error=already_connected',
    );
    render(<SignInMethodsRows security={security({})} />);
    expect(await screen.findByText('Google is already connected to this account.')).toBeTruthy();
    expect(window.location.search).toBe('?settings=account%3Aaccount');
    window.history.replaceState(null, '', '/');
  });

  it('says another email address plainly, back in Settings, and that Drive can use any Google account', async () => {
    window.history.replaceState(null, '', '/explorer?settings=profile&error=email_does_not_match');
    render(<SignInMethodsRows security={security({})} email="ada@example.com" />);
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/That Google account uses a different email address/);
    expect(alert.textContent).toMatch(/same email as your liveworkspace account/);
    expect(window.location.search).toBe('?settings=profile');
    expect(
      screen.getByText(
        'Sign in with one click, using the Google account with this same address, ada@example.com. Google Drive can use any Google account.',
      ),
    ).toBeTruthy();
    window.history.replaceState(null, '', '/');
  });

  it('says a general line for a refusal it has no words for, and nothing without Settings open', async () => {
    window.history.replaceState(null, '', '/?error=whatever');
    const first = render(<SignInMethodsRows security={security({})} />);
    await screen.findByRole('button', { name: 'Connect Google' });
    expect(screen.queryByRole('alert')).toBeNull();
    first.unmount();
    window.history.replaceState(null, '', '/?settings=profile&error=whatever');
    render(<SignInMethodsRows security={security({})} />);
    expect(await screen.findByText(/Google couldn’t be connected just now/)).toBeTruthy();
    window.history.replaceState(null, '', '/');
  });
});

describe('GitHub in Sign-in Methods', () => {
  const both = (
    google: 'connected' | 'available' | 'off',
    github: 'connected' | 'available' | 'off',
  ) => vi.fn(async () => ({ google, github }));

  it('sits beside Google, says which GitHub account signs in, and connects', async () => {
    const host = security({ signInMethods: both('connected', 'available') });
    render(<SignInMethodsRows security={host} email="ada@example.com" />);
    expect(
      await screen.findByText(
        'Sign in with one click, using the GitHub account whose verified primary email is ada@example.com.',
      ),
    ).toBeTruthy();
    expect(
      screen.getByText('Connected. Continue with Google signs you in to this account.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Connect GitHub' }));
    await waitFor(() => expect(host.connectGitHub).toHaveBeenCalledTimes(1));
    expect(host.connectGoogle).not.toHaveBeenCalled();
    expect(await screen.findByRole('button', { name: 'Connect GitHub' })).toHaveProperty(
      'textContent',
      'Connecting…',
    );
  });

  it('shows GitHub as Connected, and GitHub alone where the deployment has no Google', async () => {
    render(<SignInMethodsRows security={security({ signInMethods: both('off', 'connected') })} />);
    expect(
      await screen.findByText('Connected. Continue with GitHub signs you in to this account.'),
    ).toBeTruthy();
    expect(screen.queryByText('Google')).toBeNull();
  });

  it('hides the section, heading too, only when neither is offered', async () => {
    const { container } = render(
      <SignInMethodsRows security={security({ signInMethods: both('off', 'off') })} />,
    );
    await waitFor(() =>
      expect(container.querySelector('[data-settings-hide-section]')).toBeTruthy(),
    );
    expect(screen.queryByText('Email Code')).toBeNull();
  });

  it('says a refusal that couldn’t reach the account under the GitHub row', async () => {
    const connectGitHub = vi.fn(async () => false);
    render(
      <SignInMethodsRows
        security={security({ signInMethods: both('available', 'available'), connectGitHub })}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Connect GitHub' }));
    expect(
      await screen.findByText('Couldn’t reach your account just now. Try again in a moment.'),
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Connect GitHub' }).textContent).toBe('Connect');
  });

  it('says GitHub’s refusal in GitHub’s words, under its row, once, and takes the method off the address', async () => {
    window.history.replaceState(
      null,
      '',
      '/document/d1?settings=account%3Aaccount&method=github&error=email_does_not_match',
    );
    render(
      <SignInMethodsRows security={security({ signInMethods: both('available', 'available') })} />,
    );
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/That GitHub account’s primary email is a different address/);
    // Under GitHub's row, after its label, and Google's says nothing.
    expect(screen.getAllByRole('alert')).toHaveLength(1);
    expect(
      screen.getByText('GitHub').compareDocumentPosition(alert) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(window.location.search).toBe('?settings=account%3Aaccount');
    window.history.replaceState(null, '', '/');
  });

  it('takes the method off the address when GitHub came back connected, saying nothing', async () => {
    window.history.replaceState(null, '', '/explorer?settings=profile&method=github');
    render(
      <SignInMethodsRows security={security({ signInMethods: both('available', 'connected') })} />,
    );
    expect(
      await screen.findByText('Connected. Continue with GitHub signs you in to this account.'),
    ).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(window.location.search).toBe('?settings=profile');
    window.history.replaceState(null, '', '/');
  });
});
