// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The welcome page (liveworkspace/docs/specs/003-accounts/onboarding.md): shown only when the setup is due or under
// way, never to a finished or unreadable one; Back, Skip, Continue and Finish later each write the setting and send
// their event; a resume picks up where it was left; an invitation joins and goes to the team.

const session = vi.hoisted(() => ({
  value: {
    state: 'in',
    name: 'Sam',
    fullName: 'Sam Rivera',
    colour: null,
    picture: null,
  } as Record<string, unknown>,
}));
vi.mock('@/lib/session', () => ({
  useSession: () => session.value,
  setSessionColour: () => {},
}));
const events = vi.hoisted(() => [] as string[]);
vi.mock('@/lib/explorer/telemetry', () => ({
  ONBOARDING_TELEMETRY: {
    step: (action: string, step: string) => events.push(`${action} ${step}`),
    pick: (type: string) => events.push(`Selected ${type}`),
  },
  setExplorerConsent: () => {},
}));
// Drive offered but off: its config is counted, so a test can pin that the Connect step reads it once.
const driveConfig = vi.hoisted(() => ({ calls: 0 }));
vi.mock('@/lib/drive/client', () => ({
  welcomeDrive: () => ({
    workspaceOrigin: 'https://www.liveworkspace.app',
    myWork: async () => 'my_user_1',
    client: {
      config: async () => {
        driveConfig.calls++;
        return { ok: true, data: { enabled: false, connected: false, clientId: null } };
      },
    },
  }),
}));
vi.mock('@/lib/account-security', () => ({
  accountSecurity: { signInMethods: async () => null, connectGoogle: async () => false },
  connectGoogleToWelcome: async () => false,
}));

const { WelcomeFlow } = await import('./WelcomeFlow');
const { WELCOME_MEMORY_KEY, WELCOME_MEMORY_MS } = await import('./welcome-memory');
const { AWAY_KEY } = await import('./ConnectStep');

type Answer = { status?: number; body: unknown };
let routes: Record<string, (body: unknown) => Answer>;
let patches: unknown[];
let replace: ReturnType<typeof vi.fn>;
let assign: ReturnType<typeof vi.fn>;

const invitation = {
  id: 'i1',
  teamId: 't1',
  teamName: 'Product Design',
  organisation: 'Harbour Lane',
  role: 'member',
  invitedByName: 'Maya Chen',
  memberCount: 6,
  createdAt: Date.now() - 2 * 86_400_000,
};

function setup(onboarding: unknown, extra: Record<string, (body: unknown) => Answer> = {}) {
  routes = {
    'GET /settings': () => ({ body: { all: onboarding === undefined ? {} : { onboarding } } }),
    'PATCH /settings': (body) => {
      patches.push((body as { all: { onboarding: unknown } }).all.onboarding);
      return { body: { all: {} } };
    },
    'GET /profile': () => ({ body: { profile: { id: 'u1', name: null, color: null } } }),
    'GET /teams': () => ({ body: { teams: [], invitations: [] } }),
    ...extra,
  };
}

beforeEach(() => {
  events.length = 0;
  patches = [];
  window.localStorage.clear();
  session.value = { state: 'in', name: 'Sam', fullName: 'Sam Rivera', colour: null, picture: null };
  window.history.replaceState(null, '', '/welcome');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const url = new URL(input, window.location.href);
      const path = url.pathname.replace(/^\/api\/account/, '');
      const route = routes[`${init?.method ?? 'GET'} ${path}`];
      if (!route) return Response.json({ error: 'not_found' }, { status: 404 });
      const answer = route(init?.body ? JSON.parse(init.body as string) : null);
      return Response.json(answer.body, { status: answer.status ?? 200 });
    }),
  );
  replace = vi.fn();
  assign = vi.fn();
  const real = window.location;
  const live = Object.create(null) as Location;
  for (const key of [
    'href',
    'origin',
    'host',
    'hostname',
    'pathname',
    'search',
    'hash',
    'protocol',
  ] as const)
    Object.defineProperty(live, key, { get: () => real[key] });
  Object.defineProperty(live, 'replace', { get: () => replace });
  Object.defineProperty(live, 'assign', { get: () => assign });
  vi.spyOn(window, 'location', 'get').mockReturnValue(live);
  vi.stubGlobal(
    'matchMedia',
    () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }) as never,
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('who sees it', () => {
  it('opens at the welcome when the setup is due, and counts it reached', async () => {
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    expect(await heading('Welcome in, Sam.')).toBeTruthy();
    expect(events).toEqual(['Reached Welcome']);
    // Arriving writes nothing: due stays due until Begin.
    expect(patches).toEqual([]);
  });

  it('goes straight on when the setup is done, or cannot be read', async () => {
    setup({ status: 'done' });
    render(<WelcomeFlow />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/explorer'));
    cleanup();
    replace.mockClear();
    window.history.replaceState(null, '', '/welcome?next=%2Ftelemetry');
    setup({ status: 'due' }, { 'GET /settings': () => ({ status: 503, body: { error: 'x' } }) });
    render(<WelcomeFlow />);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/telemetry'));
  });

  it('sends someone signed out to sign in, back here after', async () => {
    session.value = { state: 'out' };
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith(`/sign-in?return=${encodeURIComponent('/welcome')}`),
    );
  });

  it('opens again from Help and Settings over a finished setup, without writing it', async () => {
    window.history.replaceState(null, '', '/welcome?again=1');
    setup({ status: 'done', skipped: [], done: ['you'] });
    render(<WelcomeFlow />);
    expect(await heading('Welcome in, Sam.')).toBeTruthy();
    press('Begin');
    expect(await heading('First, how people see you.')).toBeTruthy();
    expect(patches).toEqual([]);
    expect(events).toContain('Reached You');
  });
});

describe('moving through it', () => {
  it('Begin opens You, with no Back on the first step', async () => {
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    expect(await heading('First, how people see you.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    expect(patches.at(-1)).toEqual({ status: 'open', step: 'you', skipped: [], done: [] });
    expect(events).toEqual(['Reached Welcome', 'Completed Welcome', 'Reached You']);
  });

  it('Skip moves on and marks the step skipped; Back is a text button from the second step', async () => {
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    await heading('First, how people see you.');
    press('Skip');
    expect(await heading('Connect what you already use.')).toBeTruthy();
    expect(patches.at(-1)).toEqual({ status: 'open', step: 'connect', skipped: ['you'], done: [] });
    expect(events).toContain('Skipped You');
    const back = screen.getByRole('button', { name: 'Back' });
    expect(back.textContent).toBe('Back');
    fireEvent.click(back);
    expect(await heading('First, how people see you.')).toBeTruthy();
  });

  it('Continue saves the step and completes it', async () => {
    setup(
      { status: 'due' },
      {
        'PATCH /profile': () => ({ body: { profile: { id: 'u1', name: 'Sam R', color: null } } }),
      },
    );
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    await heading('First, how people see you.');
    fireEvent.change(screen.getByLabelText('Display Name'), { target: { value: 'Sam R' } });
    press('Continue');
    expect(await heading('Connect what you already use.')).toBeTruthy();
    expect(patches.at(-1)).toEqual({ status: 'open', step: 'connect', skipped: [], done: ['you'] });
    expect(events).toContain('Completed You');
  });

  it('Finish later leaves it for later and goes on to the destination', async () => {
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    await heading('First, how people see you.');
    press('Finish Later');
    expect(patches.at(-1)).toEqual({ status: 'later', step: 'you', skipped: [], done: [] });
    expect(events.at(-1)).toBe('Left You');
    expect(assign).toHaveBeenCalledWith('/explorer');
    const later = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Finish Later' });
    expect(later().disabled).toBe(true);
    // Back, out of the browser's cache: the flow can be left, or carried on with, again.
    const back = new Event('pageshow');
    Object.defineProperty(back, 'persisted', { value: true });
    act(() => void window.dispatchEvent(back));
    expect(later().disabled).toBe(false);
  });

  it('Skip to My Work on the welcome counts as Finish Later', async () => {
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Skip to My Work');
    expect(patches.at(-1)).toEqual({ status: 'later', skipped: [], done: [] });
    expect(events.at(-1)).toBe('Left Welcome');
    expect(assign).toHaveBeenCalledWith('/explorer');
  });
});

describe('resuming', () => {
  it('picks up where it was left, and Start over goes back to the welcome', async () => {
    setup({ status: 'later', step: 'ai', skipped: ['connect'], done: ['you'] });
    render(<WelcomeFlow />);
    expect(await heading('Choose your AI.')).toBeTruthy();
    expect(screen.getByText(/Welcome back, Sam\. Picking up at/)).toBeTruthy();
    expect(patches.at(-1)).toEqual({
      status: 'open',
      step: 'ai',
      skipped: ['connect'],
      done: ['you'],
    });
    press('Start Over');
    expect(await heading('Welcome in, Sam.')).toBeTruthy();
    expect(patches.at(-1)).toEqual({ status: 'open', skipped: [], done: [] });
  });
});

describe('moving on while a step is still saving', () => {
  const create = () => {
    let answer: () => void = () => {};
    const made = new Promise<void>((resolve) => (answer = resolve));
    setup({ status: 'open', step: 'team', skipped: [], done: ['you'] });
    const routed = fetch;
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      if (init?.method !== 'POST' || !input.endsWith('/teams')) return routed(input, init);
      await made;
      return Response.json({ id: 't2', name: 'Harbour' });
    });
    return () => act(async () => answer());
  };
  const name = async () => {
    fireEvent.click(await screen.findByRole('button', { name: /Yes, make a team/ }));
    fireEvent.change(screen.getByLabelText('Team Name'), { target: { value: 'Harbour' } });
    fireEvent.click(screen.getByRole('switch', { name: 'Make a Join Link' }));
    press('Continue');
  };

  it('keeps the person where they went, and the team they made', async () => {
    const answer = create();
    render(<WelcomeFlow />);
    await name();
    press('Back');
    await waitFor(() => expect(window.location.search).toBe('?step=tools'));
    await answer();
    await waitFor(() => expect(patches.at(-1)).toMatchObject({ done: ['you', 'team'] }));
    expect(window.location.search).toBe('?step=tools');
  });

  it('leaves the setup for later once Finish Later is pressed', async () => {
    const answer = create();
    render(<WelcomeFlow />);
    await name();
    press('Finish Later');
    await answer();
    await waitFor(() => expect(patches.at(-1)).toMatchObject({ done: ['you', 'team'] }));
    expect(patches.at(-1)).toMatchObject({ status: 'later' });
  });
});

describe('an invitation', () => {
  it('opens before the steps and joins in one press, landing in the team', async () => {
    const accepted: string[] = [];
    setup(
      { status: 'due' },
      {
        'GET /teams': () => ({ body: { teams: [], invitations: [invitation] } }),
        'POST /invitations/i1/accept': () => {
          accepted.push('i1');
          return { body: { teamId: 't1', teamName: 'Product Design', status: 'joined' } };
        },
      },
    );
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    expect(await heading('Product Design is waiting for you.')).toBeTruthy();
    expect(screen.getByText(/Maya Chen · Member · invite ends in 26 days/)).toBeTruthy();
    press('Join Product Design');
    // Joined, and the welcome carries on to You: Team is done, nothing leaves the flow.
    expect(await heading('First, how people see you.')).toBeTruthy();
    expect(accepted).toEqual(['i1']);
    expect(assign).not.toHaveBeenCalled();
    expect(patches.at(-1)).toMatchObject({ status: 'open', done: ['team'] });
    expect(events).toContain('Completed Team');
  });

  it('says why when joining is refused, and stays', async () => {
    setup(
      { status: 'due' },
      {
        'GET /teams': () => ({ body: { teams: [], invitations: [invitation] } }),
        'POST /invitations/i1/accept': () => ({ status: 403, body: { error: 'email_unverified' } }),
      },
    );
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    await heading('Product Design is waiting for you.');
    press('Join Product Design');
    expect((await screen.findByRole('alert')).textContent).toMatch(
      /Sign in with the invited address/,
    );
    expect(assign).not.toHaveBeenCalled();
  });

  it('Set Up My Profile First carries on at You', async () => {
    setup(
      { status: 'due' },
      { 'GET /teams': () => ({ body: { teams: [], invitations: [invitation] } }) },
    );
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    await heading('Product Design is waiting for you.');
    act(() => {
      press('Set Up My Profile First');
    });
    expect(await heading('First, how people see you.')).toBeTruthy();
  });
});

const remember = (memory: Record<string, unknown>) =>
  window.localStorage.setItem(
    WELCOME_MEMORY_KEY,
    JSON.stringify({
      account: 'u1',
      screen: 'ai',
      startApp: 'livedocuments',
      state: { status: 'open', step: 'ai', skipped: [], done: ['you'] },
      at: Date.now(),
      ...memory,
    }),
  );
const aiRoute = {
  'GET /ai-key': () => ({
    body: {
      available: true,
      myWork: { id: 'my_user_a', shared: false, key: null },
      teams: [],
      providers: [{ id: 'anthropic', label: 'Anthropic', defaultModel: 'm', keyPrefix: 'sk-ant-' }],
    },
  }),
};

describe('the top of the page', () => {
  it('shows no step trail, only the logo, n of its steps and Finish later', async () => {
    // Pro is off in tests, so the Pro step is left out: six steps.
    setup({ status: 'later', step: 'connect', skipped: [], done: ['you'] });
    render(<WelcomeFlow />);
    await heading('Connect what you already use.');
    expect(screen.queryByRole('list', { name: 'Setup steps' })).toBeNull();
    expect(screen.getAllByText('2 of 6').length).toBeGreaterThan(0);
    expect(screen.getByText(/Saved as you go · 2 of 6/)).toBeTruthy();
  });
});

describe('a trip out to Google from Connect', () => {
  // Connecting Google or Drive goes to Google and back (owner, 2026-12-12): it lands on the welcome again, on Connect,
  // as a continuation with no "Welcome back", never on the app or Home.
  it('comes back to Connect, still in the welcome', async () => {
    setup({ status: 'open', step: 'connect', skipped: [], done: ['you'] });
    sessionStorage.setItem(AWAY_KEY, '1');
    render(<WelcomeFlow />);
    await heading('Connect what you already use.');
    expect(screen.queryByText(/Welcome back/)).toBeNull();
    expect(assign).not.toHaveBeenCalled();
    expect(sessionStorage.getItem(AWAY_KEY)).toBeNull();
  });

  // Work Tracker 1776: Google refused the link (another email address). The step comes back as it was, with the
  // reason in place, never Better Auth's error page and never out of the welcome.
  it('comes back to Connect from a refused Google link, restored, with the reason inline', async () => {
    remember({ at: Date.now() - 60_000, screen: 'connect' });
    setup({ status: 'open', step: 'connect', skipped: [], done: ['you'] });
    sessionStorage.setItem(AWAY_KEY, '1');
    window.history.replaceState(null, '', '/welcome?step=connect&error=email_does_not_match');
    render(<WelcomeFlow />);
    await heading('Connect what you already use.');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toMatch(/That Google account uses a different email address/);
    expect(alert.textContent).toMatch(/Google Drive can use any Google account/);
    expect(screen.queryByText(/Welcome back/)).toBeNull();
    expect(assign).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
    expect(window.location.search).toBe('?step=connect');
  });
});

describe('moving between screens', () => {
  it('slides the old screen away as a hidden, unpressable copy, then lets it go', async () => {
    setup({ status: 'due' });
    const { container } = render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    await heading('First, how people see you.');
    const gone = container.querySelectorAll('[data-leaving]');
    expect(gone.length).toBeGreaterThan(0);
    for (const layer of gone) {
      expect(layer.getAttribute('aria-hidden')).toBe('true');
      expect(layer.hasAttribute('inert')).toBe(true);
    }
    // Only the arriving heading is read.
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    await waitFor(() => expect(container.querySelector('[data-leaving]')).toBeNull());
    expect(
      (container.querySelector('.wl-flow') as HTMLElement).style.getPropertyValue('--wl-dir'),
    ).toBe('1');
    press('Skip');
    await heading('Connect what you already use.');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    await heading('First, how people see you.');
    expect(
      (container.querySelector('.wl-flow') as HTMLElement).style.getPropertyValue('--wl-dir'),
    ).toBe('-1');
  });

  it('under reduced motion leaves no old copy behind: the new screen only fades in', async () => {
    vi.stubGlobal(
      'matchMedia',
      (query: string) =>
        ({
          matches: query.includes('reduce'),
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as never,
    );
    setup({ status: 'due' });
    const { container } = render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    await heading('First, how people see you.');
    expect(container.querySelector('[data-leaving]')).toBeNull();
    expect(container.querySelector('[data-reduce-motion]')).toBeTruthy();
    expect(container.querySelector('.wl-step-in')).toBeNull();
  });

  it('gives each step its own address, so the browser’s Back returns to the step before', async () => {
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    expect(window.location.search).toBe('');
    press('Begin');
    await heading('First, how people see you.');
    expect(window.location.search).toBe('?step=you');
    press('Skip');
    await heading('Connect what you already use.');
    expect(window.location.search).toBe('?step=connect');
    act(() => window.history.back());
    expect(await heading('First, how people see you.')).toBeTruthy();
    expect(window.location.search).toBe('?step=you');
    act(() => window.history.forward());
    expect(await heading('Connect what you already use.')).toBeTruthy();
  });

  it('keeps next and again beside the step in the address', async () => {
    window.history.replaceState(null, '', '/welcome?again=1&next=%2Ftelemetry');
    setup({ status: 'done' });
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    await heading('First, how people see you.');
    const params = new URLSearchParams(window.location.search);
    expect([params.get('again'), params.get('next'), params.get('step')]).toEqual([
      '1',
      '/telemetry',
      'you',
    ]);
  });
});

describe('back where you were', () => {
  it('reopens the step left within 10 minutes, with its Start pick and no Welcome back line', async () => {
    remember({ at: Date.now() - WELCOME_MEMORY_MS + 60_000, screen: 'start' });
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    expect(await heading('Create your first masterpiece.')).toBeTruthy();
    expect(screen.queryByText(/Welcome back/)).toBeNull();
    // Nothing is picked for the person: the button waits for a template.
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: /Pick a Starting Point/ }).disabled,
    ).toBe(true);
    expect(window.location.search).toBe('?step=start');
  });

  it('starts as usual after 10 minutes, for another account, and once finished', async () => {
    remember({ at: Date.now() - WELCOME_MEMORY_MS - 1 });
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    expect(await heading('Welcome in, Sam.')).toBeTruthy();
    // The old memory is gone; the welcome it opened on is the new one.
    await waitFor(() =>
      expect(
        (JSON.parse(window.localStorage.getItem(WELCOME_MEMORY_KEY)!) as { screen: string }).screen,
      ).toBe('welcome'),
    );
    cleanup();
    remember({ account: 'someone-else' });
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    expect(await heading('Welcome in, Sam.')).toBeTruthy();
    cleanup();
    remember({ screen: 'start' });
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    await heading('Create your first masterpiece.');
    press('Skip');
    // Skipping Start finishes and leaves at once: no finish screen (owner, 2026-12-12).
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/explorer'));
    await waitFor(() => expect(window.localStorage.getItem(WELCOME_MEMORY_KEY)).toBeNull());
  });

  it('remembers each move, and forgets it on Finish later', async () => {
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    await heading('First, how people see you.');
    await waitFor(() =>
      expect(JSON.parse(window.localStorage.getItem(WELCOME_MEMORY_KEY)!)).toMatchObject({
        account: 'u1',
        screen: 'you',
      }),
    );
    press('Finish Later');
    expect(window.localStorage.getItem(WELCOME_MEMORY_KEY)).toBeNull();
  });

  it('picks a choice from the picture: the AI step’s badge moves the option below', async () => {
    remember({});
    setup({ status: 'due' }, aiRoute);
    render(<WelcomeFlow />);
    await heading('Choose your AI.');
    const own = await screen.findByRole('radio', { name: /My Work’s Key/ });
    expect(own.getAttribute('aria-checked')).toBe('false');
    fireEvent.click((await screen.findAllByRole('button', { name: 'Choose My Work’s Key' }))[0]!);
    await waitFor(() => expect(own.getAttribute('aria-checked')).toBe('true'));
  });
});

describe('the end of the flow', () => {
  it('skipping Start marks the setup done and goes where the welcome was headed', async () => {
    setup({ status: 'later', step: 'start', skipped: ['team', 'connect'], done: ['you'] });
    render(<WelcomeFlow />);
    await heading('Create your first masterpiece.');
    press('Skip');
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/explorer'));
    const last = patches.at(-1) as { status: string; skipped: string[] };
    expect(last.status).toBe('done');
    expect([...last.skipped].sort()).toEqual(['connect', 'start', 'team']);
    expect(screen.queryByRole('heading', { name: /You are all set/ })).toBeNull();
  });

  it('opens the chosen start straight away, with no finish screen', async () => {
    remember({ screen: 'start', state: { status: 'open', step: 'start', skipped: [], done: [] } });
    setup({ status: 'open', step: 'start', skipped: [], done: [] });
    render(<WelcomeFlow />);
    await heading('Create your first masterpiece.');
    await waitFor(() => expect(screen.getAllByRole('radio').length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByRole('radio')[0]!);
    fireEvent.click(screen.getByRole('button', { name: /^Open / }));
    await waitFor(() => expect(assign).toHaveBeenCalledTimes(1));
    expect(String(assign.mock.calls[0]![0])).toContain('template=');
    expect(patches.at(-1)).toMatchObject({ status: 'done' });
    expect(screen.queryByRole('heading', { name: /You are all set/ })).toBeNull();
    // What was opened, by kind only (a Blank or a template), for the setup's telemetry.
    expect(events.some((e) => /^Selected Start\.(Blank|Template)$/.test(e))).toBe(true);
  });
});

describe('the Connect step’s reads', () => {
  it('reads Drive and the push devices once per visit, however often the flow re-renders', async () => {
    // A browser with push, so the step asks which devices the account keeps.
    vi.stubGlobal('PushManager', function PushManager() {});
    vi.stubGlobal('Notification', { permission: 'default' });
    Object.defineProperty(navigator, 'serviceWorker', { value: {}, configurable: true });
    let devices = 0;
    remember({
      screen: 'connect',
      state: { status: 'open', step: 'connect', skipped: [], done: [] },
    });
    setup(
      { status: 'open', step: 'connect', skipped: [], done: [] },
      {
        'GET /push/devices': () => {
          devices++;
          return { body: { publicKey: 'key', devices: [] } };
        },
      },
    );
    driveConfig.calls = 0;
    render(<WelcomeFlow />);
    await heading('Connect what you already use.');
    expect(
      await screen.findByRole('switch', { name: 'Notifications in This Browser' }),
    ).toBeTruthy();
    // The picture's items, the art and the memory all re-render the flow after the reads land.
    await act(() => new Promise((done) => setTimeout(done, 300)));
    expect(driveConfig.calls).toBe(1);
    expect(devices).toBe(1);
    Reflect.deleteProperty(navigator, 'serviceWorker');
  });
});
