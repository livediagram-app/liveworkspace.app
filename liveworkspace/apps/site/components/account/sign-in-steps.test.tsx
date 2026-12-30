// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INVITED_ADDRESS_KEY } from '@/lib/invited-address';
import { SOCIAL_MARK } from './sign-in-flow-model';
import { SignInFlow } from './SignInFlow';

// The code step (Work Tracker 1001), the end of a sign-in with nowhere to go back to (Work Tracker 1063), and the
// invited address filled in (Work Tracker 1006): Resend puts focus back in the first box, a sign-in or registration
// opened at the page itself goes on to the Explorer Home while one from an app or a page still goes back, and an
// address the Explorer's Invites kept for the tab is the form's first value.

function respond(body: unknown = {}, status = 200) {
  return Promise.resolve(new Response(JSON.stringify(body), { status }));
}

let answers: Record<string, () => Promise<Response>>;
// The page leaves with location.assign, which jsdom can't follow: recorded instead, the rest of the address live.
let assign: ReturnType<typeof vi.fn>;

beforeEach(() => {
  window.history.replaceState(null, '', '/sign-in');
  sessionStorage.clear();
  answers = {
    '/sign-in-options': () => respond({}),
    '/email-otp/send-verification-otp': () => respond({}),
    '/sign-in/email-otp': () => respond({}),
    '/get-session': () => respond({ user: { givenName: 'Ada' } }),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string) => {
      const path = new URL(input, window.location.href).pathname.replace(/^\/api\/auth/, '');
      return answers[path]?.() ?? respond({}, 404);
    }),
  );
  assign = vi.fn();
  const real = window.location;
  const live = Object.create(null) as Location;
  for (const key of ['href', 'origin', 'host', 'hostname', 'pathname', 'search', 'hash'] as const)
    Object.defineProperty(live, key, { get: () => real[key] });
  Object.defineProperty(live, 'assign', { get: () => assign });
  vi.spyOn(window, 'location', 'get').mockReturnValue(live);
  // The focus after a send waits a frame for the boxes to be enabled again.
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) =>
    setTimeout(() => run(0), 0),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const settle = () => act(async () => new Promise((r) => setTimeout(r, 0)));

async function toCodeStep(flow: 'sign-in' | 'sign-up' = 'sign-in') {
  render(<SignInFlow flow={flow} />);
  await settle();
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@example.com' } });
  fireEvent.submit(screen.getByLabelText('Email').closest('form')!);
  await settle();
}

describe('the code step', () => {
  it('puts focus back in the first box after Resend, so the new code can be typed at once', async () => {
    await toCodeStep();
    const resend = screen.getByRole('button', { name: 'Resend code' });
    resend.focus();
    fireEvent.click(resend);
    await settle();
    await settle();
    expect(screen.getByRole('status').textContent).toContain('We sent you a new code.');
    const boxes = screen.getAllByRole('textbox');
    expect(document.activeElement).toBe(boxes[0]);
  });

  it('puts focus back in the first box when Resend fails too', async () => {
    await toCodeStep();
    answers['/email-otp/send-verification-otp'] = () => respond({}, 429);
    fireEvent.click(screen.getByRole('button', { name: 'Resend code' }));
    await settle();
    await settle();
    expect(screen.getByRole('alert').textContent).toMatch(/Too many codes/);
    expect(document.activeElement).toBe(screen.getAllByRole('textbox')[0]);
  });

  it("leaves Resend's notice behind on the step after it, and on Back", async () => {
    await toCodeStep();
    fireEvent.click(screen.getByRole('button', { name: 'Resend code' }));
    await settle();
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(document.body.textContent).not.toContain('We sent you a new code.');

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@example.com' } });
    fireEvent.submit(screen.getByLabelText('Email').closest('form')!);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Resend code' }));
    await settle();
    await settle();
    answers['/get-session'] = () => respond({ user: {} });
    const boxes = screen.getAllByRole('textbox');
    '123456'.split('').forEach((d, i) => fireEvent.change(boxes[i]!, { target: { value: d } }));
    await settle();
    await settle();
    expect(screen.getByRole('heading', { name: "What's your name?" })).toBeTruthy();
    expect(document.body.textContent).not.toContain('We sent you a new code.');
  });
});

describe('the end of a sign-in, with nowhere to go back to', () => {
  async function signIn(flow: 'sign-in' | 'sign-up' = 'sign-in') {
    render(<SignInFlow flow={flow} />);
    await settle();
    if (flow === 'sign-up') {
      fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ada' } });
      fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Lovelace' } });
    }
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'a@example.com' } });
    fireEvent.submit(screen.getByLabelText('Email').closest('form')!);
    await settle();
    const boxes = screen.getAllByRole('textbox');
    '123456'.split('').forEach((d, i) => fireEvent.change(boxes[i]!, { target: { value: d } }));
    await settle();
    await settle();
  }

  it('goes straight on to the Explorer Home from /sign-in, with no card telling the person to close the tab', async () => {
    await signIn();
    expect(assign).toHaveBeenCalledWith('/explorer');
    expect(screen.queryByRole('heading', { name: "You're signed in" })).toBeNull();
    expect(document.body.textContent).not.toMatch(/close this tab|go back to the app/);
  });

  it('goes on to the Explorer Home after registering at /sign-up too', async () => {
    window.history.replaceState(null, '', '/sign-up');
    await signIn('sign-up');
    expect(assign).toHaveBeenCalledWith('/explorer');
  });

  it('goes on to the Explorer Home once a nameless account is given its name', async () => {
    answers['/get-session'] = () => respond({ user: {} });
    answers['/update-user'] = () => respond({});
    await signIn();
    expect(screen.getByRole('heading', { name: "What's your name?" })).toBeTruthy();
    expect(assign).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('First name'), { target: { value: 'Ada' } });
    fireEvent.change(screen.getByLabelText('Last name'), { target: { value: 'Lovelace' } });
    fireEvent.submit(screen.getByLabelText('First name').closest('form')!);
    await settle();
    expect(assign).toHaveBeenCalledWith('/explorer');
  });

  // The first-run setup (liveworkspace/docs/specs/003-accounts/onboarding.md "Who sees it"): a new account whose setup
  // is due takes the welcome on the way, carrying where it was going; anyone else goes straight on.
  it('takes a new account to the welcome when its setup is due, carrying where it was going', async () => {
    window.history.replaceState(null, '', '/sign-up?return=%2Ftelemetry');
    answers['/api/account/settings'] = () => respond({ all: { onboarding: { status: 'due' } } });
    await signIn('sign-up');
    await settle();
    expect(assign).toHaveBeenCalledWith('/welcome?next=%2Ftelemetry');
  });

  it.each([
    ['done', { onboarding: { status: 'done' } }],
    ['no setup at all (an account from before it)', {}],
  ])('goes straight on when the setup is %s', async (_, all) => {
    answers['/api/account/settings'] = () => respond({ all });
    await signIn();
    await settle();
    expect(assign).toHaveBeenCalledWith('/explorer');
  });

  it('goes straight on when the settings cannot be read', async () => {
    answers['/api/account/settings'] = () => respond({ error: 'unavailable' }, 503);
    await signIn();
    await settle();
    expect(assign).toHaveBeenCalledWith('/explorer');
  });

  it('still goes back to the page the header’s Sign in came from', async () => {
    window.history.replaceState(null, '', '/sign-in?return=%2Ftelemetry');
    await signIn();
    expect(assign).toHaveBeenCalledWith('/telemetry');
  });

  // CodeQL's client-side redirect alert on this path: a `return` that would leave the site is ignored (returnPath),
  // so the sign-in lands on the Explorer Home instead of the hostile address.
  it.each([
    ['//evil.example', '%2F%2Fevil.example'],
    ['https://evil.example', 'https%3A%2F%2Fevil.example'],
    ['javascript:alert(1)', 'javascript%3Aalert(1)'],
    ['/\\evil.example', '%2F%5Cevil.example'],
    ['/<tab>/evil.example', '%2F%09%2Fevil.example'],
  ])('ignores a return of %s and goes on to the Explorer Home', async (_, encoded) => {
    window.history.replaceState(null, '', `/sign-in?return=${encoded}`);
    await signIn();
    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith('/explorer');
  });

  it('still goes back to the app when the sign-in came from one', async () => {
    answers['/sign-in/email-otp'] = () =>
      respond({ url: 'https://livediagram.app/auth/callback?code=c' });
    await signIn();
    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).not.toHaveBeenCalledWith('/explorer');
  });
});

describe('an invited address', () => {
  it('fills the email field on sign-up and sign-in, and is forgotten once signed in', async () => {
    sessionStorage.setItem(INVITED_ADDRESS_KEY, 'bea@example.com');
    render(<SignInFlow flow="sign-up" />);
    await settle();
    expect(screen.getByLabelText<HTMLInputElement>('Email').value).toBe('bea@example.com');
    cleanup();
    render(<SignInFlow flow="sign-in" />);
    await settle();
    const field = screen.getByLabelText<HTMLInputElement>('Email');
    expect(field.value).toBe('bea@example.com');
    fireEvent.submit(field.closest('form')!);
    await settle();
    const boxes = screen.getAllByRole('textbox');
    '123456'.split('').forEach((d, i) => fireEvent.change(boxes[i]!, { target: { value: d } }));
    await settle();
    await settle();
    expect(sessionStorage.getItem(INVITED_ADDRESS_KEY)).toBeNull();
  });

  it('leaves the field empty without one', async () => {
    render(<SignInFlow flow="sign-in" />);
    await settle();
    expect(screen.getByLabelText<HTMLInputElement>('Email').value).toBe('');
  });
});

// Work Tracker 1776: which Google account signs in, said under Continue with Google, and Google's refusal worded for
// what it is when the browser comes back, never as an expired link.
describe('signing in with Google', () => {
  it('says Google sign-in needs the same email address, and Drive can use any, on /sign-in only', async () => {
    answers['/sign-in-options'] = () => respond({ google: true });
    render(<SignInFlow flow="sign-in" />);
    await settle();
    expect(
      screen.getByText(
        'Signing in with Google needs the Google account with the same email address as your liveworkspace account. Google Drive can use any Google account.',
      ),
    ).toBeTruthy();
    cleanup();
    render(<SignInFlow flow="sign-up" />);
    await settle();
    expect(screen.queryByText(/Signing in with Google needs/)).toBeNull();
  });

  it('says what continuing agrees to under the email step, on /sign-up and /sign-in, the policies linked', async () => {
    answers['/sign-in-options'] = () => respond({ google: true });
    for (const flow of ['sign-up', 'sign-in'] as const) {
      render(<SignInFlow flow={flow} />);
      await settle();
      const form = screen.getByLabelText('Email').closest('form')!;
      // Under the button, inside the form: Continue with Google above makes an account too.
      expect(form.querySelector('[data-terms-consent]')?.textContent).toBe(
        'By continuing you agree to the Terms of Use and Privacy Policy.',
      );
      const terms = screen.getByRole('link', { name: 'Terms of Use' });
      expect(terms.getAttribute('href')).toMatch(/\/terms$/);
      // A new tab, so the form and the signed request in the address stay put.
      expect(terms.getAttribute('target')).toBe('_blank');
      expect(screen.getByRole('link', { name: 'Privacy Policy' }).getAttribute('href')).toMatch(
        /\/privacy$/,
      );
      cleanup();
    }
  });

  it('leaves the terms line to the email step: the code step has none', async () => {
    await toCodeStep();
    expect(screen.getByRole('button', { name: 'Verify' })).toBeTruthy();
    expect(document.querySelector('[data-terms-consent]')).toBeNull();
  });

  it('words a refusal Google’s way back brought for what it is', async () => {
    answers['/sign-in-options'] = () => respond({ google: true });
    answers['/get-session'] = () => respond(null);
    sessionStorage.setItem(SOCIAL_MARK, '1');
    window.history.replaceState(
      null,
      '',
      '/sign-in?error=account_already_linked_to_different_user',
    );
    render(<SignInFlow flow="sign-in" />);
    await settle();
    await settle();
    expect(screen.getByRole('alert').textContent).toMatch(
      /already signs in to another liveworkspace account/,
    );
    expect(screen.getByRole('alert').textContent).not.toMatch(/expired/);
  });

  it('still says the refusal when the page’s first run is cut short', async () => {
    answers['/sign-in-options'] = () => respond({ google: true });
    answers['/get-session'] = () => respond(null);
    sessionStorage.setItem(SOCIAL_MARK, '1');
    window.history.replaceState(null, '', '/sign-in?error=email_does_not_match');
    // As React's development double run does: mounted, unmounted before the session answers, mounted again.
    render(<SignInFlow flow="sign-in" />).unmount();
    render(<SignInFlow flow="sign-in" />);
    await settle();
    await settle();
    expect(screen.getByRole('alert').textContent).toMatch(/uses a different email address/);
    expect(sessionStorage.getItem(SOCIAL_MARK)).toBeNull();
  });
});

// Work Tracker 2046: Continue with GitHub beside Continue with Google, offered only when the Worker has a GitHub app,
// its matching-address rule said on /sign-in, and its refusals said in GitHub's words when the browser comes back.
describe('signing in with GitHub', () => {
  const social = () =>
    (vi.mocked(fetch).mock.calls as unknown as [string, RequestInit | undefined][])
      .filter(([input]) => input.endsWith('/sign-in/social'))
      .map(
        ([, init]) =>
          JSON.parse(typeof init?.body === 'string' ? init.body : '{}') as Record<string, unknown>,
      );

  it('shows Continue with GitHub only when the Worker offers it, beside Google or alone', async () => {
    answers['/sign-in-options'] = () => respond({ google: true });
    render(<SignInFlow flow="sign-in" />);
    await settle();
    expect(screen.getByRole('button', { name: 'Continue with Google' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continue with GitHub' })).toBeNull();
    cleanup();
    answers['/sign-in-options'] = () => respond({ google: true, github: true });
    render(<SignInFlow flow="sign-up" />);
    await settle();
    const buttons = screen.getAllByRole('button', { name: /^Continue with/ });
    expect(buttons.map((b) => b.textContent)).toEqual([
      'Continue with Google',
      'Continue with GitHub',
    ]);
    cleanup();
    answers['/sign-in-options'] = () => respond({ github: true });
    render(<SignInFlow flow="sign-in" />);
    await settle();
    expect(screen.getByRole('button', { name: 'Continue with GitHub' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Continue with Google' })).toBeNull();
    expect(
      screen.getByText(
        'Signing in with GitHub needs the GitHub account whose verified primary email is the same address as your liveworkspace account.',
      ),
    ).toBeTruthy();
  });

  it('says both rules in one line on /sign-in, and none on /sign-up', async () => {
    answers['/sign-in-options'] = () => respond({ google: true, github: true });
    render(<SignInFlow flow="sign-in" />);
    await settle();
    expect(document.querySelector('[data-google-same-email]')?.textContent).toMatch(
      /^Signing in with Google or GitHub needs the account with the same email address as your liveworkspace account \(on GitHub, its verified primary email\)\./,
    );
    cleanup();
    render(<SignInFlow flow="sign-up" />);
    await settle();
    expect(document.querySelector('[data-google-same-email]')).toBeNull();
  });

  it('hands the signed request to GitHub, marking the trip as GitHub’s, and leaves', async () => {
    answers['/sign-in-options'] = () => respond({ google: true, github: true });
    answers['/sign-in/social'] = () =>
      respond({ url: 'https://github.com/login/oauth/authorize?s=1' });
    window.history.replaceState(null, '', '/sign-in?client_id=livediagram');
    render(<SignInFlow flow="sign-in" />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with GitHub' }));
    expect(await screen.findByText('Redirecting…')).toBeTruthy();
    await settle();
    expect(social()).toEqual([
      expect.objectContaining({
        provider: 'github',
        callbackURL: '/sign-in?client_id=livediagram',
        errorCallbackURL: '/sign-in?client_id=livediagram',
      }),
    ]);
    expect(sessionStorage.getItem(SOCIAL_MARK)).toBe('github');
    expect(assign).toHaveBeenCalledWith('https://github.com/login/oauth/authorize?s=1');
  });

  it('says so, and lets go, when GitHub can’t be reached', async () => {
    answers['/sign-in-options'] = () => respond({ github: true });
    answers['/sign-in/social'] = () => respond({}, 500);
    render(<SignInFlow flow="sign-in" />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with GitHub' }));
    expect((await screen.findByRole('alert')).textContent).toBe(
      'We could not reach GitHub. Try again, or use your email.',
    );
    expect(sessionStorage.getItem(SOCIAL_MARK)).toBeNull();
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: 'Continue with GitHub' }).disabled,
    ).toBe(false);
  });

  it.each([
    ['email_not_found', /no verified primary email/],
    ['access_denied', /GitHub was cancelled before it finished/],
    ['email_does_not_match', /primary email is a different address/],
    ['state_mismatch', /took too long, or started in another tab/],
  ])('words GitHub’s %s for what it is, in GitHub’s name', async (code, words) => {
    answers['/sign-in-options'] = () => respond({ github: true });
    answers['/get-session'] = () => respond(null);
    sessionStorage.setItem(SOCIAL_MARK, 'github');
    window.history.replaceState(null, '', `/sign-in?error=${code}`);
    render(<SignInFlow flow="sign-in" />);
    await settle();
    await settle();
    const alert = screen.getByRole('alert').textContent ?? '';
    expect(alert).toMatch(words);
    expect(alert).not.toMatch(/Google|expired/);
    expect(sessionStorage.getItem(SOCIAL_MARK)).toBeNull();
  });

  it('finishes the sign-in when GitHub came back signed in, as Google does', async () => {
    answers['/sign-in-options'] = () => respond({ github: true });
    sessionStorage.setItem(SOCIAL_MARK, 'github');
    render(<SignInFlow flow="sign-in" />);
    await settle();
    await settle();
    expect(assign).toHaveBeenCalled();
    expect(sessionStorage.getItem(SOCIAL_MARK)).toBeNull();
  });

  it('starts GitHub at once when sent here from an app’s address with #github', async () => {
    answers['/sign-in-options'] = () => respond({ github: true });
    answers['/sign-in/social'] = () => respond({ url: 'https://github.com/login/oauth/authorize' });
    window.history.replaceState(null, '', '/sign-in?client_id=x#github');
    render(<SignInFlow flow="sign-in" />);
    await settle();
    await settle();
    expect(social()).toEqual([expect.objectContaining({ provider: 'github' })]);
    expect(window.location.hash).toBe('');
  });

  it('on an app’s address, goes to liveworkspace.app’s own page to sign in with GitHub, even where Google may stay', async () => {
    const real = window.location;
    const onApp = Object.create(null) as Location;
    for (const key of ['href', 'host', 'hostname', 'pathname', 'search', 'hash'] as const)
      Object.defineProperty(onApp, key, { get: () => real[key] });
    Object.defineProperty(onApp, 'origin', { get: () => 'https://livediagram.app' });
    Object.defineProperty(onApp, 'assign', { get: () => assign });
    vi.spyOn(window, 'location', 'get').mockReturnValue(onApp);
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string) =>
        new URL(input, 'https://livediagram.app').pathname.endsWith('/sign-in-options')
          ? respond({
              github: true,
              google: true,
              googleOnApps: true,
              accountsUrl: 'https://www.liveworkspace.app',
            })
          : respond({}, 404),
      ),
    );
    window.history.replaceState(null, '', '/sign-in?client_id=x');
    render(<SignInFlow flow="sign-in" />);
    await settle();
    fireEvent.click(screen.getByRole('button', { name: 'Continue with GitHub' }));
    await settle();
    expect(assign).toHaveBeenCalledWith('https://www.liveworkspace.app/sign-in?client_id=x#github');
  });
});
