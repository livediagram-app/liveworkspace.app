// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { metricKey, type TelemetrySummary } from '@liveworkspace/telemetry';
import { Onboarding } from './Onboarding';

// All Apps › Onboarding (liveworkspace/docs/specs/008-telemetry/telemetry.md "The dashboard"): the first-run setup's
// steps reached, completed, skipped and left, so the step people drop off at shows.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let host: HTMLElement | null = null;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root?.unmount());
  host?.remove();
});

const days = Array.from({ length: 30 }, (_, i) => Date.UTC(2026, 10, 1) + i * 86_400_000);
const busy = {
  windows: {
    '7d': {
      rows: [
        { category: 'Onboarding', action: 'Reached', type: 'Welcome', count: 10 },
        { category: 'Onboarding', action: 'Reached', type: 'You', count: 8 },
        { category: 'Onboarding', action: 'Skipped', type: 'You', count: 2 },
        { category: 'Onboarding', action: 'Left', type: 'Team', count: 1 },
        { category: 'Onboarding', action: 'Completed', type: 'Start', count: 4 },
      ],
    },
  },
  previousWindows: { '7d': { rows: [] } },
  daily: {
    days,
    byMetric: {
      [metricKey('Onboarding', 'Reached', 'Welcome')]: days.map((_, i) => (i === 29 ? 10 : 0)),
      [metricKey('Onboarding', 'Completed', 'Start')]: days.map((_, i) => (i === 29 ? 4 : 0)),
    },
  },
} as unknown as TelemetrySummary;

const show = (summary: TelemetrySummary) =>
  act(() => root!.render(<Onboarding summary={summary} active={'7d' as never} />));

describe('Onboarding', () => {
  it('shows the welcome reached, the setup finished and each step’s moves', () => {
    show(busy);
    const text = host!.textContent;
    expect(text).toContain('Reached the Welcome');
    expect(text).toContain('of those who reached it');
    const steps = host!.querySelector('table')!;
    const rows = [...steps.querySelectorAll('tbody tr')].map((r) => r.textContent);
    expect(rows).toHaveLength(7);
    expect(rows[1]).toBe('You8020');
    expect(rows[2]).toContain('Connect');
    expect(rows[3]).toContain('Your AI');
    expect(rows[4]).toContain('Assistant and CLI');
    expect(rows[5]).toBe('Team0001');
  });

  it('says so when nobody has reached the welcome', () => {
    show({ windows: {} } as unknown as TelemetrySummary);
    expect(host!.textContent).toContain('No setups yet');
    expect(host!.querySelector('table')).toBeNull();
  });
});
