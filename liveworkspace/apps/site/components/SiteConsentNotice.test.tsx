// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ACCOUNT_TELEMETRY_KEY } from '@/lib/consent';
import { CONSENT_PREFERENCE_KEYS } from '@/lib/consent-keys';
import { SiteConsentNotice } from './SiteConsentNotice';

// The signed-in events opt-out on liveworkspace.app (Work Tracker 1946): honoured before the cookie choice is even
// asked, and kept for the first-touch boot script (lib/consent.ts).
type Hoisted = { session: { state: string }; telemetryEnabled: boolean | undefined; loads: number };
const state = vi.hoisted((): Hoisted => ({
  session: { state: 'checking' },
  telemetryEnabled: undefined,
  loads: 0,
}));
vi.mock('@/lib/session', () => ({ useSession: () => state.session }));
vi.mock('@/lib/app-settings', () => ({
  settingsStore: {
    loadApp: () => {
      state.loads += 1;
      return Promise.resolve({
        ok: true,
        data: {
          all:
            state.telemetryEnabled === undefined
              ? {}
              : { telemetryEnabled: state.telemetryEnabled },
          app: {},
        },
      });
    },
  },
}));

const root = document.documentElement;

beforeEach(() => {
  state.session = { state: 'checking' };
  state.telemetryEnabled = undefined;
  state.loads = 0;
  localStorage.clear();
  document.cookie = 'lw_first_touch=;path=/;max-age=0';
  root.setAttribute('data-lw-consent', 'ask');
});

describe('SiteConsentNotice', () => {
  it('reads every preferences key the boot script checks: the account mirror and each app', () => {
    expect(CONSENT_PREFERENCE_KEYS[0]).toBe(ACCOUNT_TELEMETRY_KEY);
    expect(CONSENT_PREFERENCE_KEYS.length).toBeGreaterThan(5);
  });

  it('a signed-in account with events off never keeps anything, and the notice goes', async () => {
    state.session = { state: 'in' };
    state.telemetryEnabled = false;
    document.cookie = 'lw_first_touch=d%3D1;path=/';
    render(<SiteConsentNotice />);
    await waitFor(() => expect(root.getAttribute('data-lw-consent')).toBe('off'));
    expect(JSON.parse(localStorage.getItem(ACCOUNT_TELEMETRY_KEY)!)).toEqual({
      telemetryEnabled: false,
    });
    expect(document.cookie).not.toContain('lw_first_touch');
  });

  it('a signed-in account with events on still asks, and drops an old mirror', async () => {
    state.session = { state: 'in' };
    localStorage.setItem(ACCOUNT_TELEMETRY_KEY, '{"telemetryEnabled":false}');
    render(<SiteConsentNotice />);
    await waitFor(() => expect(localStorage.getItem(ACCOUNT_TELEMETRY_KEY)).toBeNull());
    expect(root.getAttribute('data-lw-consent')).toBe('ask');
    expect(screen.getByRole('button', { name: 'Accept' })).toBeTruthy();
  });

  it('asks nothing of the account for a visitor, after Decline, or on the sign-in pages', async () => {
    state.session = { state: 'out' };
    const { unmount } = render(<SiteConsentNotice />);
    unmount();
    state.session = { state: 'in' };
    root.setAttribute('data-lw-consent', 'denied');
    render(<SiteConsentNotice />).unmount();
    root.setAttribute('data-lw-consent', 'ask');
    render(<SiteConsentNotice account={false} />);
    await Promise.resolve();
    expect(state.loads).toBe(0);
  });
});
