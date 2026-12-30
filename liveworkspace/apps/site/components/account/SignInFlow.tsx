'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  CODE_DIGITS,
  CodeDigits,
  type CodeDigitsHandle,
  EMPTY_CODE,
  GithubMarkIcon,
  usePageRestore,
} from '@liveworkspace/ui';
import {
  afterSignIn,
  call,
  EMAIL_PATTERN,
  handoffBind,
  isRegistering,
  onAppAddress,
  nextUrl,
  returnPath,
  signedOAuthQuery,
  timeZoneHeader,
  type SignInOptions,
} from '@/lib/accounts';
import { workspaceOrigin } from '@/lib/explorer/page-app';
import { useLocationSearch } from '@/lib/location-search';
import { loadTurnstile, type Turnstile } from '@/lib/turnstile';
import {
  AccountCard,
  AccountHeading,
  Alert,
  FIELD,
  LABEL,
  PRIMARY_BUTTON,
  QUIET_BUTTON,
} from './AccountPage';
import { TermsConsent } from '@liveworkspace/subscription-ui/terms-consent';
import { Pitch } from './Pitch';
import {
  type Step,
  type Names,
  SOCIAL_MARK,
  markedProvider,
  socialNames,
  storage,
  codeDayMessage,
  field,
} from './sign-in-flow-model';
import { NameFields, GoogleGlyph } from './SignInFlowParts';
import { forgetInvitedAddress, invitedAddress } from '@/lib/invited-address';
import { onboardingDetour, WELCOME_PATH } from '@/lib/onboarding';
import { sameOriginPath } from '@liveworkspace/auth-client/return-path';
import {
  PROVIDER_NAMES,
  sameEmailLine,
  signInRefusal,
  type SignInProvider,
} from '@liveworkspace/sites/sign-in-refusals';
import { cutText } from '@liveworkspace/model-core/text-cut';
export { codeDayMessage } from './sign-in-flow-model';

// Signing in and registering (liveworkspace/docs/specs/010-site/site.md "Accounts"): an email code, Google or GitHub, and
// the person's first and last name. The page is static; an app's OAuth request rides in its query,
// signed by the accounts Worker, and goes back with each step so the sign-in finishes in the app.

type Flow = 'sign-in' | 'sign-up';

// Where a sign-in with nowhere to go back to ends.
const EXPLORER_HOME = '/explorer';

// Continue with Google and Continue with GitHub: one outlined button each, the provider's mark and its name.
const SOCIAL_BUTTON =
  'relative flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:border-slate-500 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:border-slate-400 dark:hover:bg-slate-800';

export function SignInFlow({ flow }: { flow: Flow }) {
  const signingUp = flow === 'sign-up';
  const [options, setOptions] = useState<SignInOptions | null>(null);
  const [step, setStepOnly] = useState<Step>('email');
  const [title, setTitle] = useState(signingUp ? 'Create Your Account' : 'Sign In');
  const [error, setErrorText] = useState('');
  const [notice, setNotice] = useState('');
  // "We sent you a new code" is the code step's: a step it leaves for never carries it.
  const setStep = (next: Step) => {
    setNotice('');
    setStepOnly(next);
  };
  const [busy, setBusy] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [digits, setDigits] = useState<readonly string[]>(EMPTY_CODE);
  // The query the page was opened with: the signed OAuth request.
  const search = useLocationSearch();

  const names = useRef<Names | null>(null);
  const continueTo = useRef<string | null>(null);
  const verifying = useRef(false);
  const digitBoxes = useRef<CodeDigitsHandle>(null);
  const captchaBox = useRef<HTMLDivElement>(null);
  const captcha = useRef<{ turnstile: Turnstile; widget: string } | null>(null);
  // Whether the widget's token went with a send. It is reset only when the next send needs one, so the code
  // step doesn't run a fresh check (and show the widget again) right after the email step's.
  const captchaSpent = useRef(false);
  const nameStepGiven = useRef<HTMLInputElement>(null);
  const emailField = useRef<HTMLInputElement>(null);

  // Arrived from an invitation (the Explorer's Invites kept the invited address in this tab, lib/invited-address.ts):
  // the address the invitation was sent to is filled in, so the account made is the one invited.
  useEffect(() => {
    const given = invitedAddress();
    if (given && emailField.current && !emailField.current.value) emailField.current.value = given;
  }, []);

  const setError = (message: string) => {
    setErrorText(message);
    if (message) setNotice('');
  };

  // Turnstile only draws itself when it wants a press; until then it takes no room.
  const siteKey = options?.turnstileSiteKey ?? '';
  useEffect(() => {
    const box = captchaBox.current;
    if (!siteKey || !box) return;
    let widget: { turnstile: Turnstile; widget: string } | null = null;
    let cancelled = false;
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled) return;
        widget = {
          turnstile,
          widget: turnstile.render(box, {
            sitekey: siteKey,
            size: 'flexible',
            appearance: 'interaction-only',
          }),
        };
        captcha.current = widget;
      })
      .catch(() => setError('We could not load the security check. Refresh to try again.'));
    return () => {
      cancelled = true;
      if (widget) widget.turnstile.remove(widget.widget);
      captcha.current = null;
    };
  }, [siteKey]);

  const nameMax = options?.nameMaxLength ?? 80;

  function namesFrom(form: HTMLFormElement): Names | null {
    const read = (name: string) => cutText(field(form, name), nameMax);
    const givenName = read('givenName');
    const familyName = read('familyName');
    if (!givenName) return (setError('Please enter your first name.'), null);
    if (!familyName) return (setError('Please enter your last name.'), null);
    return { givenName, familyName };
  }

  // Turnstile takes a moment to clear a visitor, and again after each reset, so a quick submit or
  // Resend waits for its token rather than being refused for not having one.
  async function captchaToken(): Promise<string> {
    if (!siteKey) return '';
    if (captchaSpent.current && captcha.current) {
      captcha.current.turnstile.reset(captcha.current.widget);
      captchaSpent.current = false;
    }
    for (let waited = 0; waited < 15000; waited += 200) {
      const token = captcha.current?.turnstile.getResponse(captcha.current.widget);
      if (token) return token;
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    return '';
  }

  async function sendCode(to: string): Promise<boolean> {
    const token = await captchaToken();
    const result = await call(
      '/email-otp/send-verification-otp',
      { email: to, type: 'sign-in' },
      { 'x-captcha-response': token },
    );
    captchaSpent.current = true;
    if (result.ok) return true;
    setError(
      codeDayMessage(result.data.code, options ? socialNames(options) : null) ??
        (result.status === 429
          ? 'Too many codes requested. Wait a minute and try again.'
          : 'We could not send a code. Check the address and try again.'),
    );
    return false;
  }

  async function onEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const form = event.currentTarget;
    if (signingUp) {
      names.current = namesFrom(form);
      if (!names.current) return;
    }
    const address = field(form, 'email').toLowerCase();
    if (!EMAIL_PATTERN.test(address)) return setError('Please enter a valid email address.');
    setBusy('Sending code…');
    const sent = await sendCode(address);
    setBusy(null);
    if (!sent) return;
    setEmail(address);
    setDigits(EMPTY_CODE);
    setStep('code');
  }

  // The first box takes focus whenever the code step opens.
  useEffect(() => {
    if (step === 'code') digitBoxes.current?.focus();
    if (step === 'name') nameStepGiven.current?.focus();
  }, [step]);

  async function verify(otp: string) {
    if (verifying.current) return;
    setError('');
    if (!/^[0-9]{6}$/.test(otp)) return setError('The code is 6 digits.');
    verifying.current = true;
    setBusy('Verifying…');
    // A new account takes the names typed on the registration page; an existing one keeps its own.
    const chosen = names.current;
    const result = await call('/sign-in/email-otp', {
      email,
      otp,
      oauth_query: signedOAuthQuery(window.location.search),
      ...(chosen ? { ...chosen, name: `${chosen.givenName} ${chosen.familyName}` } : {}),
    });
    verifying.current = false;
    // Busy on through the session check, the continue and the navigation (busy-buttons.md): only a failure or a
    // step that stays on this page lets go.
    if (!result.ok) {
      setBusy(null);
      setDigits(EMPTY_CODE);
      // Once the boxes are enabled again (CodeDigits waits for it).
      digitBoxes.current?.focus();
      return setError(
        result.data.code === 'TOO_MANY_ATTEMPTS'
          ? 'Too many wrong codes. Request a new one.'
          : result.status === 429
            ? 'Too many attempts. Wait a minute and try again.'
            : 'That code is wrong or has expired.',
      );
    }
    continueTo.current = typeof result.data.url === 'string' ? result.data.url : null;
    const session = await call('/get-session', undefined, timeZoneHeader());
    const user = session.ok
      ? (session.data.user as { givenName?: unknown } | undefined)
      : undefined;
    if (user && !user.givenName) {
      // Registered with names, but the address already had a nameless account: give it these.
      if (chosen && (await saveNames(chosen))) return finish();
      setBusy(null);
      setTitle("What's your name?");
      setStep('name');
      return;
    }
    await finish();
  }

  async function saveNames(chosen: Names): Promise<boolean> {
    const result = await call('/update-user', {
      ...chosen,
      name: `${chosen.givenName} ${chosen.familyName}`,
    });
    return result.ok;
  }

  async function onName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    const chosen = namesFrom(event.currentTarget);
    if (!chosen) return;
    setBusy('Saving…');
    if (!(await saveNames(chosen))) {
      setBusy(null);
      return setError('We could not save your name. Please try again.');
    }
    await finish();
  }

  // The last step: leaves the page (busy stays on until the browser has gone), or lets go of busy where it stays.
  async function finish() {
    forgetInvitedAddress();
    const query = window.location.search;
    if (isRegistering(query)) {
      const next = nextUrl(
        await call('/oauth2/continue', { created: true, oauth_query: signedOAuthQuery(query) }),
      );
      // Under an app's address, by way of liveworkspace.app, so the session is there too.
      if (next) return window.location.assign(await afterSignIn(next, query));
      setBusy(null);
      return setError('That sign-in has expired. Go back to the app and try again.');
    }
    if (continueTo.current) {
      const next = await afterSignIn(continueTo.current, query);
      // Signed in here for an app (its OAuth callback, on its own origin): a new account takes the welcome first and
      // goes on to the app after it (onboarding.md "Who sees it"). On an app's address the hand-off does the same.
      const forApp =
        !onAppAddress() && new URL(next, window.location.href).origin !== window.location.origin;
      if (!forApp) return window.location.assign(next);
      // The welcome hands on to the app's own address, not this callback: its one-time code would expire meanwhile,
      // and the app signs in again at once from the session made here.
      const detour = await onboardingDetour(`${new URL(next, window.location.href).origin}/`);
      return window.location.assign(detour.startsWith(WELCOME_PATH) ? detour : next);
    }
    // Signed in from the site's header: back to the page it was on. Opened at /sign-in or /sign-up itself, with
    // nowhere to go back to: on to the Explorer's Home, where the work is (a path on this address, so on an app's
    // own address it is that app's Explorer). A new account on liveworkspace.app's own pages takes the welcome on the
    // way, when its setup is due (liveworkspace/docs/specs/003-accounts/onboarding.md "Who sees it"); on an app's
    // address it goes straight on, and that app's Home shows Finish setting up instead.
    // Normalised as the browser resolves it, as the welcome's own destinations are, before it leaves.
    const dest = sameOriginPath(returnPath(query)) ?? EXPLORER_HOME;
    return window.location.assign(onAppAddress() ? dest : await onboardingDetour(dest));
  }

  async function resend() {
    setError('');
    setBusy('resend');
    const sent = await sendCode(email);
    setBusy(null);
    if (sent) {
      setNotice('We sent you a new code.');
      setDigits(EMPTY_CODE);
    }
    // Back to the first box, as after a wrong code, so the new code can be typed straight away: the boxes and the
    // Resend button were disabled while it sent, which left focus on the page body. CodeDigits
    // waits until they are enabled again.
    digitBoxes.current?.focus();
  }

  // Continue with Google or GitHub: the page leaves for the provider and comes back to itself (or straight to the app).
  async function social(provider: SignInProvider, given: SignInOptions | null = options) {
    setError('');
    setBusy(provider);
    // Under an app's address, while the provider can't come back to it (GitHub never can: its OAuth app has one
    // callback, on liveworkspace.app): the same request on liveworkspace.app's own page, which starts it there
    // (`#google`, `#github`) and signs in there, as Google always has.
    if (onAppAddress() && given && (provider === 'github' || !given.googleOnApps)) {
      // liveworkspace.app's address for this one when the options name none, so the page always leaves (a bare
      // `#google` on this page would only change the hash).
      const accounts = given.accountsUrl || workspaceOrigin();
      return window.location.assign(
        `${accounts}${window.location.pathname}${window.location.search}#${provider}`,
      );
    }
    storage((s) => s.setItem(SOCIAL_MARK, provider));
    const here = window.location.pathname + window.location.search;
    const next = nextUrl(
      await call('/sign-in/social', {
        provider,
        callbackURL: here,
        errorCallbackURL: here,
        oauth_query: signedOAuthQuery(window.location.search),
      }),
    );
    if (next) return window.location.assign(next);
    storage((s) => s.removeItem(SOCIAL_MARK));
    setBusy(null);
    setError(`We could not reach ${PROVIDER_NAMES[provider]}. Try again, or use your email.`);
  }

  // Back into this page from the browser's cache: kept as it was when it left, busy. Pressable again.
  usePageRestore(() => {
    verifying.current = false;
    setBusy(null);
  });

  // Once, on arrival: the deployment's options, and the end of a trip to Google or GitHub.
  useEffect(() => {
    let cancelled = false;
    void call('/sign-in-options').then((result) => {
      if (cancelled) return;
      const data = result.data as Partial<SignInOptions>;
      const given: SignInOptions = {
        turnstileSiteKey: typeof data.turnstileSiteKey === 'string' ? data.turnstileSiteKey : '',
        google: data.google === true,
        github: data.github === true,
        nameMaxLength: typeof data.nameMaxLength === 'number' ? data.nameMaxLength : 80,
        accountsUrl: typeof data.accountsUrl === 'string' ? data.accountsUrl : '',
        googleOnApps: data.googleOnApps === true,
      };
      setOptions(given);
      // Sent here from an app's address to sign in with Google or GitHub (`#google`, `#github`): start it at once.
      const sent = window.location.hash.slice(1);
      if ((sent === 'google' || sent === 'github') && given[sent] && !onAppAddress()) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        void social(sent, given);
      }
    });
    // Kept for the tab: the hand-off at the end needs it, whatever pages come between.
    handoffBind(window.location.search);
    // Back from Google or GitHub: signed in, or with the provider's refusal in the query.
    const back = markedProvider(storage((st) => st.getItem(SOCIAL_MARK)));
    if (back) {
      void call('/get-session', undefined, timeZoneHeader()).then((session) => {
        if (cancelled) return;
        // Taken only once answered: a run cut short (React's development double run) leaves it for the next one,
        // which would otherwise say nothing (Work Tracker 1776).
        storage((st) => st.removeItem(SOCIAL_MARK));
        if (session.ok && session.data.user) void finish();
        else {
          // The provider's refusal, worded for what it is (another address, no verified address, a cancel, a stale
          // trip), never as an expired link (Work Tracker 1776, 2046).
          const refused = new URLSearchParams(window.location.search).get('error');
          if (refused !== null) setError(signInRefusal(refused, 'sign-in', back).body);
        }
      });
    }
    return () => {
      cancelled = true;
    };
  }, []);

  const code = digits.join('');
  const working = busy !== null;

  return (
    <>
      <AccountCard>
        <AccountHeading title={title}>
          One free account that works for every app in liveworkspace.
        </AccountHeading>
        {error && <Alert tone="error">{error}</Alert>}
        {notice && <Alert tone="notice">{notice}</Alert>}

        {step === 'email' && options && (options.google || options.github) && (
          <div className="mb-4 flex flex-col gap-4">
            <div className="flex flex-col gap-3">
              {options.google && (
                <button
                  type="button"
                  onClick={() => void social('google')}
                  disabled={working}
                  className={SOCIAL_BUTTON}
                >
                  <GoogleGlyph />
                  <span>{busy === 'google' ? 'Redirecting…' : 'Continue with Google'}</span>
                </button>
              )}
              {options.github && (
                <button
                  type="button"
                  onClick={() => void social('github')}
                  disabled={working}
                  className={SOCIAL_BUTTON}
                >
                  <GithubMarkIcon size={20} className="text-slate-900 dark:text-white" />
                  <span>{busy === 'github' ? 'Redirecting…' : 'Continue with GitHub'}</span>
                </button>
              )}
            </div>
            {/* Which account signs in (Work Tracker 1776, 2046): a new account takes the provider's own address. */}
            {!signingUp && (
              <p
                data-google-same-email=""
                className="-mt-2 text-[13px] leading-[18px] text-slate-600 dark:text-slate-400"
              >
                {sameEmailLine(options)}
              </p>
            )}
            <div
              aria-hidden
              className="flex items-center gap-2 text-xs tracking-wider text-slate-600 uppercase before:flex-1 before:border-t before:border-slate-200 after:flex-1 after:border-t after:border-slate-200 dark:text-slate-400 dark:before:border-slate-700 dark:after:border-slate-700"
            >
              or
            </div>
          </div>
        )}

        {step === 'email' && (
          <form
            onSubmit={(event) => void onEmail(event)}
            noValidate
            className="flex flex-col gap-4"
          >
            {signingUp && <NameFields prefix="new" max={nameMax} autoFocus />}
            <div>
              <label htmlFor="email" className={LABEL}>
                Email
              </label>
              <input
                ref={emailField}
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                autoFocus={!signingUp}
                className={FIELD}
              />
            </div>
            <button type="submit" disabled={working} className={PRIMARY_BUTTON}>
              {busy === 'Sending code…'
                ? busy
                : signingUp
                  ? 'Create Account'
                  : 'Continue with Email'}
            </button>
            {/* What making an account agrees to, Google's way or the code's (sign-in.md "The terms"). */}
            <TermsConsent className="text-center text-xs leading-normal text-slate-600 dark:text-slate-400" />
          </form>
        )}

        {step === 'code' && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void verify(code);
            }}
            noValidate
            className="flex flex-col gap-4"
          >
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              We sent a verification code to{' '}
              <strong className="text-slate-900 dark:text-slate-100">{email}</strong>. Enter it
              below.
            </p>
            <CodeDigits
              ref={digitBoxes}
              digits={digits}
              onDigits={setDigits}
              onComplete={(full) => void verify(full)}
              disabled={working}
              boxClassName={`${FIELD} h-13 w-11 p-0 text-center text-xl font-semibold`}
            />
            <button
              type="submit"
              disabled={working || code.length !== CODE_DIGITS}
              className={PRIMARY_BUTTON}
            >
              {busy === 'Verifying…' ? busy : 'Verify'}
            </button>
            <div className="flex justify-between">
              <button
                type="button"
                onClick={() => void resend()}
                disabled={working}
                className={QUIET_BUTTON}
              >
                Resend code
              </button>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStep('email');
                }}
                disabled={working}
                className={QUIET_BUTTON}
              >
                Back
              </button>
            </div>
          </form>
        )}

        {step === 'name' && (
          <form onSubmit={(event) => void onName(event)} noValidate className="flex flex-col gap-4">
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-400">
              What should we call you? Your name shows on your work and to your teammates.
            </p>
            <NameFields prefix="name" max={nameMax} givenRef={nameStepGiven} />
            <button type="submit" disabled={working} className={PRIMARY_BUTTON}>
              {busy === 'Saving…' ? busy : 'Continue'}
            </button>
          </form>
        )}

        <div ref={captchaBox} className="mt-4 empty:hidden" />

        {step === 'email' && (
          <p className="mt-6 text-center text-sm text-slate-600 dark:text-slate-400">
            {signingUp ? 'Already have an account? ' : 'New to liveworkspace? '}
            {/* The other page keeps the signed request, so switching mid-sign-in still finishes
                back in the app. */}
            <a
              href={`${signingUp ? '/sign-in' : '/sign-up'}${search}`}
              className="relative touch-target-y font-medium text-slate-900 hover:underline dark:text-slate-200"
            >
              {signingUp ? 'Sign In' : 'Create an Account'}
            </a>
          </p>
        )}
      </AccountCard>
      <Pitch social={options ? socialNames(options) : null} />
    </>
  );
}
