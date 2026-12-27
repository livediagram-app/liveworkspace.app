import { describe, expect, it } from 'vitest';
import {
  isPlatformHelpTelemetryEvent,
  isPlatformOwnTelemetryEvent,
  KIT_TELEMETRY_ACTIONS,
  KIT_TELEMETRY_TYPES,
  ONBOARDING_TELEMETRY_STEPS,
  ONBOARDING_TELEMETRY_PICKS,
  PLATFORM_OWN_TELEMETRY_EVENTS,
  WORKSPACE_TELEMETRY_PICKS,
} from './platform-events';
import { TELEMETRY_APPS } from './apps';
import { TELEMETRY_TYPE_PATTERN } from './wire';

describe("liveworkspace.app's own events", () => {
  it('takes each kit step with a kit token, and nothing else', () => {
    for (const action of KIT_TELEMETRY_ACTIONS) {
      for (const type of KIT_TELEMETRY_TYPES) {
        expect(isPlatformOwnTelemetryEvent({ category: 'Kit', action, type })).toBe(true);
      }
    }
    expect(isPlatformOwnTelemetryEvent({ category: 'Kit', action: 'Started' })).toBe(false);
    expect(
      isPlatformOwnTelemetryEvent({ category: 'Kit', action: 'Started', type: 'Anything' }),
    ).toBe(false);
    expect(
      isPlatformOwnTelemetryEvent({ category: 'Kit', action: 'Opened', type: 'SoftwareProject' }),
    ).toBe(false);
    expect(isPlatformOwnTelemetryEvent({ category: 'Document', action: 'Created' })).toBe(false);
  });

  it('holds only tokens the wire accepts, one pair per step', () => {
    expect(Object.keys(PLATFORM_OWN_TELEMETRY_EVENTS)).toEqual([
      ...KIT_TELEMETRY_ACTIONS.map((a) => `Kit·${a}`),
      'Token·Created',
      'Intro·Opened',
      'Intro·Played',
      'Intro·Selected',
      'Intro·Ended',
      'Intro·Closed',
      'Intro·Refused',
      'Onboarding·Reached',
      'Onboarding·Skipped',
      'Onboarding·Completed',
      'Onboarding·Left',
      'Onboarding·Selected',
      'Workspace·Selected',
    ]);
    // What the setup's people choose, and the Explorer's newer controls: bounded tokens only.
    expect(
      isPlatformOwnTelemetryEvent({
        category: 'Onboarding',
        action: 'Selected',
        type: 'Start.Blank',
      }),
    ).toBe(true);
    expect(
      isPlatformOwnTelemetryEvent({
        category: 'Workspace',
        action: 'Selected',
        type: 'Apps.Several',
      }),
    ).toBe(true);
    expect(
      isPlatformOwnTelemetryEvent({ category: 'Workspace', action: 'Selected', type: 'acme.com' }),
    ).toBe(false);
    for (const type of [...ONBOARDING_TELEMETRY_PICKS, ...WORKSPACE_TELEMETRY_PICKS])
      expect(type).toMatch(TELEMETRY_TYPE_PATTERN);
    // The first-run setup (onboarding.md "Behaviour"): by step, and nothing else.
    expect(
      isPlatformOwnTelemetryEvent({ category: 'Onboarding', action: 'Reached', type: 'Tools' }),
    ).toBe(true);
    expect(
      isPlatformOwnTelemetryEvent({ category: 'Onboarding', action: 'Left', type: 'sam@x.co' }),
    ).toBe(false);
    for (const type of ONBOARDING_TELEMETRY_STEPS) expect(type).toMatch(TELEMETRY_TYPE_PATTERN);
    // The front door's tour (tours.md "Telemetry"): where it was opened from, and nothing else typed but chapters.
    expect(
      isPlatformOwnTelemetryEvent({ category: 'Intro', action: 'Opened', type: 'Chapter' }),
    ).toBe(true);
    expect(isPlatformOwnTelemetryEvent({ category: 'Intro', action: 'Played', type: null })).toBe(
      true,
    );
    expect(isPlatformOwnTelemetryEvent({ category: 'Intro', action: 'Played', type: 'Card' })).toBe(
      false,
    );
    expect(isPlatformOwnTelemetryEvent({ category: 'Token', action: 'Created', type: 'MCP' })).toBe(
      true,
    );
    // An app's CLI signing in on liveworkspace.app's OAuth pages (mcp.md "The app MCPs fold in").
    expect(isPlatformOwnTelemetryEvent({ category: 'Token', action: 'Created', type: 'Cli' })).toBe(
      true,
    );
    expect(
      isPlatformOwnTelemetryEvent({ category: 'Token', action: 'Created', type: 'Manual' }),
    ).toBe(false);
    for (const type of KIT_TELEMETRY_TYPES) expect(type).toMatch(TELEMETRY_TYPE_PATTERN);
  });
});

describe("the All Apps help's events", () => {
  it('takes article views and votes by id, search outcomes and scope moves', () => {
    for (const event of [
      { category: 'Help', action: 'View', type: 'using-tabs' },
      { category: 'Help', action: 'Helpful', type: 'tips-format-painter' },
      { category: 'Help', action: 'Unhelpful', type: 'sharing' },
      { category: 'Help', action: 'Searched', type: 'NoResults' },
      { category: 'Help', action: 'Changed', type: 'Scope.livediagram' },
    ])
      expect(isPlatformOwnTelemetryEvent(event), JSON.stringify(event)).toBe(true);
  });

  it('takes a switch to every app the help centre serves, and to All Apps', () => {
    for (const scope of [...TELEMETRY_APPS.map((app) => app.replace('.app', '')), 'all'])
      expect(
        isPlatformOwnTelemetryEvent({
          category: 'Help',
          action: 'Changed',
          type: `Scope.${scope}`,
        }),
        scope,
      ).toBe(true);
  });

  it('refuses anything else, never a query or a free word', () => {
    for (const event of [
      { category: 'Help', action: 'View' },
      { category: 'Help', action: 'Searched', type: 'share link' },
      { category: 'Help', action: 'Changed', type: 'Scope.liveworkspace' },
      { category: 'Help', action: 'Opened', type: 'using-tabs' },
      { category: 'Help', action: 'View', type: 'Using Tabs' },
    ])
      expect(isPlatformHelpTelemetryEvent(event), JSON.stringify(event)).toBe(false);
  });
});
