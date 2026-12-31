// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Get Pro on the welcome's Pro step (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow", step 6): the flow
// is saved at Start before the checkout opens, and the checkout comes back to the welcome there. Within the 10-minute
// memory (welcome-memory.ts) the return opens where the memory says, so the memory must say Start too, not Pro.

const checkout = vi.hoisted(() => vi.fn(() => new Promise<void>(() => {})));
vi.mock('@/lib/session', () => ({
  useSession: () => ({
    state: 'in',
    name: 'Sam',
    fullName: 'Sam Rivera',
    colour: null,
    picture: null,
  }),
  setSessionColour: () => {},
}));
vi.mock('@/lib/explorer/telemetry', () => ({
  ONBOARDING_TELEMETRY: { step: () => {}, pick: () => {} },
  setExplorerConsent: () => {},
}));
vi.mock('@/lib/drive/client', () => ({
  welcomeDrive: () => ({
    workspaceOrigin: 'https://www.liveworkspace.app',
    myWork: async () => 'my_user_1',
    client: {
      config: async () => ({
        ok: true,
        data: { enabled: false, connected: false, clientId: null },
      }),
    },
  }),
}));
vi.mock('@/lib/account-security', () => ({
  accountSecurity: { signInMethods: async () => null, connectGoogle: async () => false },
  connectGoogleToWelcome: async () => false,
}));
vi.mock('@/components/subscription/SiteSubscription', () => ({
  SiteSubscription: ({ children }: { children: ReactNode }) => <>{children}</>,
}));
vi.mock('@liveworkspace/subscription-ui', () => ({
  ProBadge: () => null,
  billingErrorMessage: () => 'Could not start the checkout.',
  PRICE_PERIOD: 'a member a month',
  memberPrice: () => '£6',
  usePrices: () => ({}),
  useSubscription: () => ({
    status: 'ready',
    me: { personal: { tier: 'free', owner: { kind: 'user', id: 'u1' } } },
  }),
  useBilling: () => ({ checkout }),
}));
vi.mock('@liveworkspace/subscription-ui/flag', () => ({ proOn: () => true }));

const { WelcomeFlow } = await import('./WelcomeFlow');
const { WELCOME_MEMORY_KEY } = await import('./welcome-memory');

let patches: unknown[];
let stored: unknown;

beforeEach(() => {
  patches = [];
  stored = {
    status: 'open',
    step: 'pro',
    skipped: [],
    done: ['you', 'connect', 'ai', 'tools', 'team'],
  };
  window.localStorage.clear();
  window.history.replaceState(null, '', '/welcome?step=pro');
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init?: RequestInit) => {
      const path = new URL(input, window.location.href).pathname.replace(/^\/api\/account/, '');
      const method = init?.method ?? 'GET';
      if (method === 'GET' && path === '/settings')
        return Response.json({ all: { onboarding: stored } });
      if (method === 'PATCH' && path === '/settings') {
        stored = (JSON.parse(init!.body as string) as { all: { onboarding: unknown } }).all
          .onboarding;
        patches.push(stored);
        return Response.json({ all: {} });
      }
      if (path === '/profile')
        return Response.json({ profile: { id: 'u1', name: null, color: null } });
      if (path === '/teams') return Response.json({ teams: [], invitations: [] });
      return Response.json({ error: 'not_found' }, { status: 404 });
    }),
  );
  vi.stubGlobal(
    'matchMedia',
    () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }) as never,
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Get Pro on the welcome', () => {
  it('comes back from the checkout at Start, the 10-minute memory included', async () => {
    window.localStorage.setItem(
      WELCOME_MEMORY_KEY,
      JSON.stringify({
        account: 'u1',
        screen: 'pro',
        startApp: 'livediagram',
        state: stored,
        at: Date.now(),
      }),
    );
    render(<WelcomeFlow />);
    fireEvent.click(await screen.findByRole('button', { name: /Get Pro/ }));
    await waitFor(() => expect(checkout).toHaveBeenCalled());
    expect(patches.at(-1)).toMatchObject({ step: 'start' });
    expect(window.location.search).toBe('?step=start');
    expect(JSON.parse(window.localStorage.getItem(WELCOME_MEMORY_KEY)!)).toMatchObject({
      screen: 'start',
    });
    // The checkout returns: the page opens again.
    cleanup();
    render(<WelcomeFlow />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Create your first masterpiece.' }),
    ).toBeTruthy();
  });
});
