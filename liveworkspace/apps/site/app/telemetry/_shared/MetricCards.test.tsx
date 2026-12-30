// @vitest-environment jsdom
// Sign-Ups and Sign-Ins by Method on an app's Pages tab (liveworkspace/docs/specs/008-telemetry/telemetry.md "How people
// sign in"): what the stacks say, when they began, what they are compared with, and Not Known only when there is one.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildTelemetrySummary, type TelemetryDailyRow } from '@liveworkspace/telemetry';
import { LIVEPLANNER } from '../liveplanner/config';
import { TelemetryAppProvider } from './app';
import { MetricGroups } from './MetricCards';
import { MethodsCountedProvider, methodsCounted } from './methods-counted';
import { dropRetiredEvents } from './retired-events';
import { SIGN_UP_SPLITS } from './signup-splits';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const NOW = Date.UTC(2027, 0, 20, 15);
const row = (daysBack: number, action: string, type: string | null, count: number) =>
  ({
    day: new Date(NOW - daysBack * 86_400_000).toISOString().slice(0, 10),
    app: 'liveplanner.app',
    category: 'Session',
    action,
    type,
    count,
  }) satisfies TelemetryDailyRow;

let root: Root;
let host: HTMLElement;
beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

// The stacks as AppDashboard hands them on: counted from the raw summary, drawn from the one with nothing retired.
function show(rows: TelemetryDailyRow[], counted = true) {
  const raw = buildTelemetrySummary(NOW, 'liveplanner.app', ['liveplanner.app'], rows);
  act(() =>
    root.render(
      <TelemetryAppProvider value={LIVEPLANNER}>
        <MethodsCountedProvider value={counted ? methodsCounted(raw) : null}>
          <MetricGroups
            groups={[{ title: 'Methods', metrics: SIGN_UP_SPLITS.slice(0, 2) }]}
            summary={dropRetiredEvents(raw, LIVEPLANNER.isRetired)}
            active="today"
          />
        </MethodsCountedProvider>
      </TelemetryAppProvider>,
    ),
  );
}
const legends = () =>
  [...host.querySelectorAll('ul')].map((ul) =>
    [...ul.querySelectorAll('li')].map((li) => li.textContent),
  );
const text = () => host.textContent ?? '';

describe('the method stacks', () => {
  it('count the three methods, say what they mean and when they began, and compare nothing yet', () => {
    show([
      row(0, 'SignedUp', null, 9),
      row(3, 'SignedUpWith', 'AlreadySignedIn', 7),
      row(0, 'AccountCreated', 'Google', 2),
      row(0, 'AccountCreated', 'Email', 1),
      row(0, 'AccountSignedIn', 'Unknown', 1),
    ]);
    expect(legends()[0]).toEqual(['Email1', 'Google2', 'GitHub0']);
    expect(legends()[1]).toEqual(['Email0', 'Google0', 'GitHub0', 'Not Known1']);
    expect(text()).toContain('The total isn’t this app’s sign-ups');
    expect(text()).toMatch(/Counted this way since (20 Jan|Jan 20)/);
    expect(text()).not.toMatch(/Already Signed In/);
    expect(text()).not.toContain('the day before');
  });

  it('say nothing of a beginning that is past, and have no Not Known with nothing counted', () => {
    show([row(1, 'AccountCreated', 'Email', 1)]);
    expect(text()).not.toContain('Counted this way');
    show([]);
    expect(legends()[1]).toEqual(['Email0', 'Google0', 'GitHub0']);
    show([row(0, 'SignedUp', null, 3)]);
    expect(text()).toContain('Nothing has been counted this way yet.');
    // A view that isn't an app's dashboard says nothing about it.
    show([row(0, 'SignedUp', null, 3)], false);
    expect(text()).not.toContain('this way yet');
  });
});
