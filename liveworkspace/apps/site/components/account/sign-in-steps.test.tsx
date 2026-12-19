// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INVITED_ADDRESS_KEY } from '@/lib/invited-address';
import { GOOGLE_MARK } from './sign-in-flow-model';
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
    sessionStorage.setItem(GOOGLE_MARK, '1');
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
    sessionStorage.setItem(GOOGLE_MARK, '1');
    window.history.replaceState(null, '', '/sign-in?error=email_does_not_match');
    // As React's development double run does: mounted, unmounted before the session answers, mounted again.
    render(<SignInFlow flow="sign-in" />).unmount();
    render(<SignInFlow flow="sign-in" />);
    await settle();
    await settle();
    expect(screen.getByRole('alert').textContent).toMatch(/uses a different email address/);
    expect(sessionStorage.getItem(GOOGLE_MARK)).toBeNull();
  });
});
