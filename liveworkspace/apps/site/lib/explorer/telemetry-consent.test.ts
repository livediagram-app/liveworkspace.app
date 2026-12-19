// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { ACCOUNT_TELEMETRY_KEY } from '../consent';
import { setExplorerConsent, setGuestTelemetryChoice, __resetExplorerTelemetry } from './telemetry';

// The person's events choice reaches the cookie choice (telemetry.md "Consent first", Work Tracker 1946): off, the
// first touch and the last-active-day stamp go, and a signed-in account's is kept for the boot script.
const root = document.documentElement;

beforeEach(() => {
  __resetExplorerTelemetry();
  localStorage.clear();
  root.setAttribute('data-lw-consent', 'granted');
  document.cookie = 'lw_first_touch=d%3D1;path=/';
  localStorage.setItem('liveplanner:v2:last-active-day', '2026-12-17');
});

describe('the events choice and the cookie choice', () => {
  it("a signed-in account's events off: mirrored, and nothing kept", () => {
    setExplorerConsent(false);
    expect(localStorage.getItem(ACCOUNT_TELEMETRY_KEY)).toBe('{"telemetryEnabled":false}');
    expect(document.cookie).not.toContain('lw_first_touch');
    expect(localStorage.getItem('liveplanner:v2:last-active-day')).toBeNull();
    expect(root.getAttribute('data-lw-consent')).toBe('off');
  });

  it("a signed-in account's events on: no mirror, and what was accepted stays", () => {
    localStorage.setItem(ACCOUNT_TELEMETRY_KEY, '{"telemetryEnabled":false}');
    setExplorerConsent(true);
    expect(localStorage.getItem(ACCOUNT_TELEMETRY_KEY)).toBeNull();
    expect(document.cookie).toContain('lw_first_touch');
  });

  it("a guest's events: off forgets what was kept, the browser's own choice is never mirrored", () => {
    setExplorerConsent(null);
    expect(localStorage.getItem(ACCOUNT_TELEMETRY_KEY)).toBeNull();
    setGuestTelemetryChoice(true);
    expect(document.cookie).toContain('lw_first_touch');
    setGuestTelemetryChoice(false);
    expect(document.cookie).not.toContain('lw_first_touch');
    expect(root.getAttribute('data-lw-consent')).toBe('off');
  });
});
