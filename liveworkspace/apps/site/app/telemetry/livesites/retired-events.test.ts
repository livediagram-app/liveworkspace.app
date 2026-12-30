import { describe, expect, it } from 'vitest';
import { metricKey, type TelemetrySummary } from '@livesites/api-schema';
import { dropRetiredEvents as dropRetired } from '../_shared/retired-events';
import { isRetiredEvent } from './retired-events';

const dropRetiredEvents = (summary: TelemetrySummary) => dropRetired(summary, isRetiredEvent);

// docs/specs/017-telemetry/telemetry.md "Retired features": these events never reach a chart.

describe('isRetiredEvent', () => {
  it("retires Home's Landing and Nav arrivals, whose charts went, not the first-run Home", () => {
    expect(isRetiredEvent('Home', 'Opened', 'Landing')).toBe(true);
    expect(isRetiredEvent('Home', 'Opened', 'Nav')).toBe(true);
    expect(isRetiredEvent('Home', 'Opened', 'Welcome')).toBe(false);
  });

  it('retires the isometric view and its help article, not the other modes', () => {
    expect(isRetiredEvent('Canvas', 'Used', 'Isometric')).toBe(true);
    expect(isRetiredEvent('Help', 'View', 'isometric-mode')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'isometric-mode')).toBe(true);
    expect(isRetiredEvent('Canvas', 'Used', 'Laser')).toBe(false);
    expect(isRetiredEvent('UI', 'Toggled', 'PatternExport')).toBe(false);
    // The Isometric background pattern followed the view on 2026-10-25; the other patterns carry on.
    expect(isRetiredEvent('Canvas', 'Changed', 'Isometric')).toBe(true);
    expect(isRetiredEvent('Canvas', 'Changed', 'Crosshatch')).toBe(false);
  });

  it('retires the Tab Window, its tour and its help article, not the other tours', () => {
    expect(isRetiredEvent('Element', 'Added', 'TabWindow')).toBe(true);
    expect(isRetiredEvent('Element', 'Changed', 'TabWindowTab')).toBe(true);
    expect(isRetiredEvent('UI', 'Used', 'TabWindowOpen')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'TabWindowTourOffer')).toBe(true);
    expect(isRetiredEvent('UI', 'View', 'TabWindowTourStepOpen')).toBe(true);
    expect(isRetiredEvent('UI', 'Toggled', 'TabWindowTourSeenOff')).toBe(true);
    expect(isRetiredEvent('Help', 'View', 'tab-windows')).toBe(true);
    expect(isRetiredEvent('UI', 'Opened', 'tab-windows')).toBe(true);
    expect(isRetiredEvent('Element', 'Added', 'Stack')).toBe(false);
    expect(isRetiredEvent('UI', 'Opened', 'StackTourOffer')).toBe(false);
  });

  it('retires an agent’s drawing: its tools, commands, views and refusals, not its site changes', () => {
    expect(isRetiredEvent('Mcp', 'Used', 'UpdateSite')).toBe(true);
    expect(isRetiredEvent('Mcp', 'Used', 'ChangePages')).toBe(true);
    expect(isRetiredEvent('Cli', 'Used', 'ElementAdd')).toBe(true);
    expect(isRetiredEvent('Agent', 'Viewed', 'Outline')).toBe(true);
    expect(isRetiredEvent('Agent', 'Held', 'Mcp')).toBe(true);
    expect(isRetiredEvent('Agent', 'Conflicted', 'Cli')).toBe(true);
    expect(isRetiredEvent('Mcp', 'Used', 'ChangeSite')).toBe(false);
    expect(isRetiredEvent('Cli', 'Used', 'SiteChange')).toBe(false);
    expect(isRetiredEvent('Agent', 'Viewed', 'Overview')).toBe(false);
    expect(isRetiredEvent('Agent', 'Applied', 'Mcp')).toBe(false);
  });

  it('keeps everything that still exists', () => {
    expect(isRetiredEvent('Document', 'Undone', null)).toBe(false);
    expect(isRetiredEvent('Help', 'View', 'undo')).toBe(false);
    expect(isRetiredEvent('UI', 'Opened', 'undo')).toBe(false);
    expect(isRetiredEvent('Activity', 'Opened', null)).toBe(false);
    expect(isRetiredEvent('UI', 'Opened', 'Settings')).toBe(false);
  });

  it("retires an AI tool's and a CLI's tokens, which liveworkspace.app counts in its own name", () => {
    expect(isRetiredEvent('Token', 'Created', 'MCP')).toBe(true);
    expect(isRetiredEvent('Token', 'Created', 'Cli')).toBe(true);
    expect(isRetiredEvent('Token', 'Created', 'Manual')).toBe(false);
    expect(isRetiredEvent('Token', 'Removed', null)).toBe(false);
  });
});

describe('dropRetiredEvents', () => {
  const tabWindow = metricKey('Element', 'Added', 'TabWindow');
  const undone = metricKey('Document', 'Undone', null);
  const summary = {
    enabled: true,
    generatedAt: 0,
    windows: {
      today: {
        total: 5,
        rows: [
          { category: 'Element', action: 'Added', type: 'TabWindow', count: 2 },
          { category: 'Document', action: 'Undone', type: null, count: 3 },
        ],
      },
      last7: { total: 3, rows: [{ category: 'Document', action: 'Undone', type: null, count: 3 }] },
      last30: {
        total: 3,
        rows: [{ category: 'Document', action: 'Undone', type: null, count: 3 }],
      },
    },
    daily: {
      days: [1, 2],
      totals: [4, 6],
      byCategory: { Element: [1, 2], Document: [3, 4] },
      byMetric: { [tabWindow]: [1, 2], [undone]: [3, 4] },
    },
  } as unknown as TelemetrySummary;

  it('takes retired rows out of the windows and their totals', () => {
    const out = dropRetiredEvents(summary);
    expect(out.windows.today.rows.map((r) => r.action)).toEqual(['Undone']);
    expect(out.windows.today.total).toBe(3);
    expect(out.windows.last7).toBe(summary.windows.last7);
  });

  it('takes retired series out of the daily lines', () => {
    const daily = dropRetiredEvents(summary).daily!;
    expect(Object.keys(daily.byMetric)).toEqual([undone]);
    expect(daily.byCategory.Document).toEqual([3, 4]);
    expect(daily.totals).toEqual([3, 4]);
  });
});

// docs/specs/017-telemetry/telemetry.md: a deployment with telemetry off answers `{ enabled: false }` alone, and the
// dashboard shows that it is off. Dropping retired events from it threw, which read as a failed request.
describe('dropRetiredEvents on a deployment with telemetry off', () => {
  it('hands the summary back as it came', () => {
    const off = { enabled: false } as unknown as TelemetrySummary;
    expect(() => dropRetiredEvents(off)).not.toThrow();
    expect(dropRetiredEvents(off)).toBe(off);
  });
});
