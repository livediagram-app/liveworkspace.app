// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OnboardingState } from '@liveworkspace/platform-kit/onboarding';

// Finish setting up on Home (liveworkspace/docs/specs/003-accounts/onboarding.md "Finish setting up, on Home"): shown
// while the setup is due or left part way, never to an account without one (from before it) or a guest; Dismiss marks
// it done on every device.

const store = vi.hoisted(() => ({
  all: {} as Record<string, unknown>,
  patches: [] as Record<string, unknown>[],
  gate: null as Promise<void> | null,
  refuse: false,
  // Held before a write is answered.
  hold: null as Promise<void> | null,
}));
vi.mock('@/lib/app-settings', () => ({
  settingsStore: {
    loadApp: async () => {
      const all = store.all;
      await store.gate;
      return { ok: true, data: { all, app: {} } };
    },
    rememberShared: () => {},
    patchShared: async (patch: Record<string, unknown>) => {
      store.patches.push(patch);
      await store.hold;
      if (store.refuse) return { ok: false, error: 'offline' };
      return { ok: true, data: { all: { ...store.all, ...patch } } };
    },
  },
}));
vi.mock('./telemetry', () => ({ setExplorerConsent: () => {}, trackHomeBannerOff: () => {} }));
vi.mock('@/lib/explorer/telemetry', () => ({
  setExplorerConsent: () => {},
  trackHomeBannerOff: () => {},
}));

const { SetupCard, stepsLeftLine } = await import('./SetupCard');
const { SETUP_LAST_KEY, useExplorerSettings } = await import('@/lib/explorer/settings');

afterEach(() => {
  cleanup();
  store.all = {};
  store.patches = [];
  store.gate = null;
  store.refuse = false;
  store.hold = null;
  localStorage.clear();
});

const state = (s: Partial<OnboardingState>): OnboardingState => ({
  status: 'later',
  skipped: [],
  done: [],
  ...s,
});

describe('the card', () => {
  it('says how many steps are left and names them', () => {
    expect(stepsLeftLine(state({ done: ['you', 'tools'] }))).toBe(
      '4 steps left: Connect, Your AI, Team and Start.',
    );
    expect(stepsLeftLine(state({ done: ['you'] }))).toBe(
      '5 steps left: Connect, Your AI, Assistant and CLI, Team and Start.',
    );
    expect(stepsLeftLine(state({ done: ['team'] }))).toBe(
      '5 steps left: You, Connect, Your AI, Assistant and CLI, and Start.',
    );
    expect(stepsLeftLine(state({ done: ['you', 'connect', 'ai', 'tools', 'team'] }))).toBe(
      '1 step left: Start.',
    );
  });

  it('continues at the welcome, and Dismiss takes it away at once', () => {
    const onDismiss = vi.fn();
    render(
      <SetupCard
        state={state({})}
        href="https://liveworkspace.app/welcome"
        onDismiss={onDismiss}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Finish setting up' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Continue setup' }).getAttribute('href')).toBe(
      'https://liveworkspace.app/welcome',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(onDismiss).toHaveBeenCalled();
    expect(screen.queryByRole('heading', { name: 'Finish setting up' })).toBeNull();
  });
});

describe('when Home shows it', () => {
  it.each([
    ['due', { status: 'due' }, true],
    ['left for later', { status: 'later', step: 'ai', done: ['you'] }, true],
    ['left open', { status: 'open', step: 'team' }, true],
    ['done', { status: 'done' }, false],
  ])('%s', async (_, onboarding, shown) => {
    store.all = { onboarding };
    const { result } = renderHook(() => useExplorerSettings('livediagram', 'account'));
    await waitFor(() => expect(result.current.heroHidden).toBeDefined());
    expect(result.current.setup !== null).toBe(shown);
  });

  it('never for an account from before it, nor a guest', async () => {
    const { result } = renderHook(() => useExplorerSettings('livediagram', 'account'));
    await waitFor(() => expect(result.current.heroHidden).toBeDefined());
    expect(result.current.setup).toBeNull();
    store.all = { onboarding: { status: 'due' } };
    const guest = renderHook(() => useExplorerSettings('livediagram', 'guest'));
    expect(guest.result.current.setup).toBeNull();
  });

  it('Dismiss marks it done on every device', async () => {
    store.all = { onboarding: { status: 'later', done: ['you'] } };
    const { result } = renderHook(() => useExplorerSettings('livediagram', 'account'));
    await waitFor(() => expect(result.current.setup).not.toBeNull());
    act(() => result.current.onDismissSetup());
    expect(result.current.setup).toBeNull();
    expect(store.patches).toEqual([{ onboarding: { status: 'done', skipped: [], done: ['you'] } }]);
  });
});

// Home has no load shift (Work Tracker 1833's browser check): the card paints with what this browser last read, before
// the account's settings answer, and follows the answer.
describe('on the first paint', () => {
  afterEach(() => localStorage.clear());
  const KEY = 'liveworkspace:explorer-setup-last:acct_1';

  it('shows the card this browser last saw at once, then keeps what the settings say', async () => {
    localStorage.setItem(KEY, JSON.stringify({ status: 'later', done: ['you'] }));
    store.all = { onboarding: { status: 'done' } };
    const { result } = renderHook(() => useExplorerSettings('livediagram', 'account', 'acct_1'));
    await waitFor(() => expect(result.current.heroHidden).toBeDefined());
    expect(result.current.setup).toBeNull();
    expect(JSON.parse(localStorage.getItem(KEY)!)).toEqual({ status: 'done' });
  });

  it('draws the kept card on the very first render', () => {
    localStorage.setItem(KEY, JSON.stringify({ status: 'due' }));
    const seen: unknown[] = [];
    renderHook(() => {
      const settings = useExplorerSettings('livediagram', 'account', 'acct_1');
      seen.push(settings.setup);
      return settings;
    });
    expect(seen[0]).toMatchObject({ status: 'due' });
  });

  it('keeps the read’s answer for the next load, and nothing for a guest or without an id', async () => {
    store.all = { onboarding: { status: 'later', done: ['you'] } };
    const { result } = renderHook(() => useExplorerSettings('livediagram', 'account', 'acct_1'));
    await waitFor(() => expect(result.current.setup).not.toBeNull());
    expect(JSON.parse(localStorage.getItem(KEY)!)).toMatchObject({ status: 'later' });
    localStorage.setItem(
      'liveworkspace:explorer-setup-last:guest_1',
      JSON.stringify({ status: 'due' }),
    );
    const guest = renderHook(() => useExplorerSettings('livediagram', 'guest', 'guest_1'));
    expect(guest.result.current.setup).toBeNull();
  });

  it('Dismiss before the read takes the kept card away and marks it done', () => {
    localStorage.setItem(KEY, JSON.stringify({ status: 'later', done: ['you'] }));
    const { result } = renderHook(() => useExplorerSettings('livediagram', 'account', 'acct_1'));
    expect(result.current.setup).not.toBeNull();
    act(() => result.current.onDismissSetup());
    expect(result.current.setup).toBeNull();
    expect(store.patches[0]).toEqual({
      onboarding: { status: 'done', skipped: [], done: ['you'] },
    });
  });

  it('keeps the banner hidden and the card dismissed when the settings land after', async () => {
    let open = () => {};
    store.gate = new Promise((resolve) => (open = resolve));
    const onboarding = { status: 'later', done: ['you'] };
    store.all = { homeBanner: true, onboarding };
    // The card as this browser last saw it, shown before the read.
    localStorage.setItem(SETUP_LAST_KEY('user_a'), JSON.stringify(onboarding));
    const { result } = renderHook(() => useExplorerSettings('livediagram', 'account', 'user_a'));
    expect(result.current.setup).not.toBeNull();
    act(() => {
      result.current.onHideHero();
      result.current.onDismissSetup();
    });
    await act(async () => open());
    await waitFor(() => expect(result.current.heroHidden).toBe(true));
    expect(result.current.setup).toBeNull();
  });

  it('sends a second layout save only once the first is answered, so the newest is what stays', async () => {
    const { result } = renderHook(() => useExplorerSettings('livediagram', 'account'));
    await waitFor(() => expect(result.current.spaceLayouts?.layouts).not.toBeNull());
    let answer = () => {};
    store.hold = new Promise((resolve) => (answer = resolve));
    const saves: Promise<boolean>[] = [];
    const save = (space: string) =>
      act(async () => void saves.push(result.current.spaceLayouts!.save(space, [['trash'], []])));
    await save('personal');
    await save('team_1');
    await save('team_2');
    expect(store.patches).toHaveLength(1);
    await act(async () => answer());
    expect(await Promise.all(saves)).toEqual([true, true, true]);
    // The one overtaken while waiting is never sent: the last holds every space's.
    expect(store.patches).toHaveLength(2);
    expect(Object.keys(store.patches[1]!.spaceLayouts as object).sort()).toEqual([
      'personal',
      'team_1',
      'team_2',
    ]);
  });

  it('says whether a space’s layout was kept', async () => {
    const { result } = renderHook(() => useExplorerSettings('livediagram', 'account'));
    // Before the settings are read there is no map to write it into.
    expect(await result.current.spaceLayouts!.save('personal', [['trash'], [], []])).toBe(false);
    await waitFor(() => expect(result.current.spaceLayouts?.layouts).not.toBeNull());
    await act(async () => {
      expect(await result.current.spaceLayouts!.save('personal', [['trash'], [], []])).toBe(true);
    });
    store.refuse = true;
    await act(async () => {
      expect(await result.current.spaceLayouts!.save('personal', [[], ['trash'], []])).toBe(false);
    });
  });
});
