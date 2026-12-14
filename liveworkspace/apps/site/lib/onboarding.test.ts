import { afterEach, describe, expect, it, vi } from 'vitest';
import type { OnboardingState } from '@liveworkspace/platform-kit/onboarding';
import {
  onboardingDetour,
  readOnboardingSetting,
  welcomeAgain,
  welcomeHref,
  welcomeNext,
  writeOnboarding,
  type OnboardingRead,
} from './onboarding';

// The first-run setup's detour and its addresses (liveworkspace/docs/specs/003-accounts/onboarding.md "Who sees it"):
// due goes to the welcome; anything else, a failed read or a slow one goes where the person was going; /welcome
// accepts only a path on this site as `next`.

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const answer = (read: OnboardingRead) => () => Promise.resolve(read);
const due: OnboardingRead = { ok: true, state: { status: 'due', skipped: [], done: [] }, all: {} };

describe('the detour after a sign-up', () => {
  it('goes to the welcome when the setup is due, carrying the destination', async () => {
    expect(await onboardingDetour('/explorer', answer(due))).toBe('/welcome');
    expect(await onboardingDetour('/telemetry', answer(due))).toBe('/welcome?next=%2Ftelemetry');
  });

  it.each<[string, OnboardingState]>([
    ['open', { status: 'open', step: 'ai', skipped: [], done: ['you'] }],
    ['later', { status: 'later', skipped: [], done: [] }],
    ['done', { status: 'done', skipped: [], done: [] }],
  ])('goes straight on when it is %s', async (_, state) => {
    expect(await onboardingDetour('/explorer', answer({ ok: true, state, all: {} }))).toBe(
      '/explorer',
    );
  });

  it('goes straight on when there is no setup at all (an account from before it)', async () => {
    expect(await onboardingDetour('/explorer', answer({ ok: true, state: null, all: {} }))).toBe(
      '/explorer',
    );
  });

  it('fails open: a refused or thrown read goes straight on', async () => {
    expect(await onboardingDetour('/explorer', answer({ ok: false }))).toBe('/explorer');
    expect(await onboardingDetour('/explorer', () => Promise.reject(new Error('boom')))).toBe(
      '/explorer',
    );
  });
});

describe('reading the setting', () => {
  it('reads the shared scope’s onboarding', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({ all: { onboarding: { status: 'open', step: 'team' }, x: 1 } }),
      ),
    );
    const read = await readOnboardingSetting();
    expect(read).toEqual({
      ok: true,
      state: { status: 'open', step: 'team', skipped: [], done: [] },
      all: { onboarding: { status: 'open', step: 'team' }, x: 1 },
    });
  });

  it('gives up after the timeout, so a slow read never holds the person', async () => {
    vi.useFakeTimers();
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise<Response>(() => {})),
    );
    const read = readOnboardingSetting(1500);
    await vi.advanceTimersByTimeAsync(1500);
    expect(await read).toEqual({ ok: false });
  });

  it('says so when the API refuses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Response.json({ error: 'unauthorized' }, { status: 401 })),
    );
    expect(await readOnboardingSetting()).toEqual({ ok: false });
  });

  it('writes progress to the shared scope, never anything but the state', async () => {
    const fetch = vi.fn(async (..._: unknown[]) => Response.json({}));
    vi.stubGlobal('fetch', fetch);
    expect(
      await writeOnboarding({ status: 'open', step: 'ai', skipped: ['team'], done: ['you'] }),
    ).toBe(true);
    const [, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe('PATCH');
    expect(JSON.parse(init.body as string)).toEqual({
      all: { onboarding: { status: 'open', step: 'ai', skipped: ['team'], done: ['you'] } },
    });
  });

  it('a failed write is only false', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    expect(await writeOnboarding({ status: 'later', skipped: [], done: [] })).toBe(false);
  });
});

describe('the welcome’s addresses', () => {
  it('builds the address with next and again', () => {
    expect(welcomeHref(null)).toBe('/welcome');
    expect(welcomeHref('/explorer')).toBe('/welcome');
    expect(welcomeHref('/explorer', true)).toBe('/welcome?again=1');
    expect(welcomeHref('/telemetry?x=1')).toBe('/welcome?next=%2Ftelemetry%3Fx%3D1');
  });

  it('accepts only a path on this site as next', () => {
    expect(welcomeNext('?next=%2Ftelemetry')).toBe('/telemetry');
    expect(welcomeNext('')).toBe('/explorer');
    expect(welcomeNext('?next=https%3A%2F%2Fevil.example')).toBe('/explorer');
    expect(welcomeNext('?next=%2F%2Fevil.example')).toBe('/explorer');
    expect(welcomeNext('?next=%2Fwelcome%3Fagain%3D1')).toBe('/explorer');
  });

  it('reads again', () => {
    expect(welcomeAgain('?again=1')).toBe(true);
    expect(welcomeAgain('?next=%2Fx')).toBe(false);
  });
});
