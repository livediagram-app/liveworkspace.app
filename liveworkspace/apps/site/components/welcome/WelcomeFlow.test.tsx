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
  },
  setExplorerConsent: () => {},
}));
vi.mock('@/lib/drive/client', () => ({ cloudSyncHost: () => null }));
vi.mock('@/lib/account-security', () => ({
  accountSecurity: { signInMethods: async () => null, connectGoogle: async () => false },
}));

const { WelcomeFlow } = await import('./WelcomeFlow');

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
    fireEvent.change(screen.getByLabelText('Display name'), { target: { value: 'Sam R' } });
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
    press('Finish later');
    expect(patches.at(-1)).toEqual({ status: 'later', step: 'you', skipped: [], done: [] });
    expect(events.at(-1)).toBe('Left You');
    expect(assign).toHaveBeenCalledWith('/explorer');
  });

  it('Skip to my work on the welcome counts as Finish later', async () => {
    setup({ status: 'due' });
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Skip to my work');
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
    press('Start over');
    expect(await heading('Welcome in, Sam.')).toBeTruthy();
    expect(patches.at(-1)).toEqual({ status: 'open', skipped: [], done: [] });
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
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/explorer/team?id=t1'));
    expect(accepted).toEqual(['i1']);
    // Not done: Home shows the card for the rest.
    expect(patches.at(-1)).toEqual({ status: 'later', skipped: [], done: ['team'] });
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

  it('Set up my profile first carries on at You', async () => {
    setup(
      { status: 'due' },
      { 'GET /teams': () => ({ body: { teams: [], invitations: [invitation] } }) },
    );
    render(<WelcomeFlow />);
    await heading('Welcome in, Sam.');
    press('Begin');
    await heading('Product Design is waiting for you.');
    act(() => {
      press('Set up my profile first');
    });
    expect(await heading('First, how people see you.')).toBeTruthy();
  });
});
