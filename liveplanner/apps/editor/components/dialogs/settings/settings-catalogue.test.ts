import { describeSettingsCatalogue } from '@liveworkspace/editor-suites/settings-catalogue-suite';
import { describe, expect, it } from 'vitest';
import { HELP_ARTICLES } from '@/lib/help-articles';
import { SETTINGS_CATEGORIES, settingsCategoryPath, visibleCategories } from './settings-catalogue';
import { TELEMETRY_TYPE_PATTERN, upgradeLegacyPreferences } from '@liveplanner/api-schema';
import type { UserPreferences } from '@/lib/user-preferences';

describeSettingsCatalogue({
  SETTINGS_CATEGORIES,
  visibleCategories,
  settingsCategoryPath,
  HELP_ARTICLES,
  TELEMETRY_TYPE_PATTERN,
  workbenchKeeps: 'tours',
  emailRows: ['notifyComments', 'notifyActionAssigned'],
  mouseRows: null,
});

const ALL_ROWS = SETTINGS_CATEGORIES.flatMap((c) => c.rows);
const TOGGLES = ALL_ROWS.filter((r) => r.kind === 'toggle');
// The switches inside toggle groups (the tours): each its own preference, checked like a toggle row's.
const SWITCHES = TOGGLES;
describe('settings catalogue', () => {
  it('gives each Plan tour track its own row, named for itself', () => {
    // docs/specs/026-plan/plan-tour.md "Where it appears": Boards Tour and Sheets Tour, never "Plan Tour".
    const boards = SWITCHES.find((r) => r.key === 'planTourSeen-boards')!;
    const sheets = SWITCHES.find((r) => r.key === 'planTourSeen-sheets')!;
    expect([boards.label, sheets.label]).toEqual(['Boards Tour', 'Sheets Tour']);
    expect(boards.read({ planTourTracks: ['boards'] })).toBe(false);
    expect(sheets.read({ planTourTracks: ['boards'] })).toBe(true);
    // On forgets this track alone; off answers it alone.
    expect(boards.write({ planTourTracks: ['boards', 'sheets'] }, true)).toEqual({
      planTourSeen: false,
      planTourTracks: ['sheets'],
    });
    expect(sheets.write({}, false)).toEqual({ planTourSeen: false, planTourTracks: ['sheets'] });
    expect(boards.event.on).toBe('BoardsTourSeenOff');
    expect(sheets.event.off).toBe('SheetsTourSeenOn');
  });

  it('keeps every track answered for someone who had Power user mode on, so one back on leaves the others', () => {
    // docs/specs/007-editor/power-user-mode.md "What happens to stored preferences": the blob as it is read.
    const power = upgradeLegacyPreferences({ powerUserMode: true, planTourSeen: true });
    const boards = SWITCHES.find((r) => r.key === 'planTourSeen-boards')!;
    const sheets = SWITCHES.find((r) => r.key === 'planTourSeen-sheets')!;
    expect(boards.read(power)).toBe(false);
    const next = boards.write(power, true);
    expect(boards.read(next)).toBe(true);
    expect(sheets.read(next)).toBe(false);
  });

  // docs/specs/007-editor/user-preferences.md "Getting Started": a category of its own, one switch per tour in
  // the order the tours come.
  it('gives the tours a category of their own, a switch each with its own article', () => {
    const tours = SETTINGS_CATEGORIES.find((c) => c.id === 'tours')!;
    expect(tours.rows.map((r) => [r.key, r.kind, r.label, r.helpArticle])).toEqual([
      // A tour of several tracks: one switch over them all, then each track's own row beneath it.
      ['planTourSeen', 'toggle', 'Plan Tours', 'planTour'],
      ['planTourSeen-boards', 'toggle', 'Boards Tour', 'planTour'],
      ['planTourSeen-card-types', 'toggle', 'Card Types Tour', 'planTour'],
      ['planTourSeen-board-setup', 'toggle', 'Board Setup Tour', 'planTour'],
      ['planTourSeen-sheets', 'toggle', 'Sheets Tour', 'planTour'],
      ['planTourSeen-dashboards', 'toggle', 'Dashboards Tour', 'planDashboards'],
      ['formTourSeen', 'toggle', 'Forms Tour', 'planForms'],
      ['suggestNextApp', 'toggle', 'Suggest Other Apps', undefined],
    ]);
    // One shared explanation under the section heading, not one per row.
    expect(tours.sectionNotes?.['Offer Again']?.note).toMatch(/close Settings/);
    const accessibility = SETTINGS_CATEGORIES.find((c) => c.id === 'accessibility')!;
    expect(accessibility.rows.some((r) => r.key.toLowerCase().includes('tour'))).toBe(false);
  });

  it('tracks each tour switch against its preference, as it always has', () => {
    const tours = SETTINGS_CATEGORIES.find((c) => c.id === 'tours')!;
    expect(tours.rows.map((r) => (r.kind === 'toggle' ? [r.event.on, r.event.off] : null))).toEqual(
      [
        ['PlanTourSeenOff', 'PlanTourSeenOn'],
        ['BoardsTourSeenOff', 'BoardsTourSeenOn'],
        ['CardTypesTourSeenOff', 'CardTypesTourSeenOn'],
        ['BoardSetupTourSeenOff', 'BoardSetupTourSeenOn'],
        ['SheetsTourSeenOff', 'SheetsTourSeenOn'],
        ['DashboardsTourSeenOff', 'DashboardsTourSeenOn'],
        ['FormTourSeenOff', 'FormTourSeenOn'],
        ['SuggestionsOn', 'SuggestionsOff'],
      ],
    );
  });

  it('writes only its own key, so one switch never moves another', () => {
    const before: UserPreferences = { homeBanner: false, telemetryEnabled: false };
    // A tour of several tracks also writes its answered list (lib/tour-tracks.ts).
    const own: Record<string, string[]> = {
      // A tour track's row writes the answered list and clears the tour's single flag (lib/tour-tracks.ts).
      planTourSeen: ['planTourSeen', 'planTourTracks'],
      'planTourSeen-boards': ['planTourSeen', 'planTourTracks'],
      'planTourSeen-card-types': ['planTourSeen', 'planTourTracks'],
      'planTourSeen-board-setup': ['planTourSeen', 'planTourTracks'],
      'planTourSeen-sheets': ['planTourSeen', 'planTourTracks'],
      'planTourSeen-dashboards': ['planTourSeen', 'planTourTracks'],
    };
    for (const row of TOGGLES) {
      const after = row.write(before, !row.read(before));
      const changed = Object.keys({ ...before, ...after }).filter(
        (k) => before[k as keyof UserPreferences] !== after[k as keyof UserPreferences],
      );
      expect(changed, row.key).toEqual(own[row.key] ?? [row.key]);
    }
  });

  // Plan has no AI assistant and no diagram canvas: their categories are gone for good.
  it('offers no AI, Layers, Map or Quick Style category', () => {
    const ids = visibleCategories({ emailEnabled: true, signedIn: true }).map((c) => c.id);
    for (const gone of ['ai', 'layers', 'map', 'quickStyle']) expect(ids).not.toContain(gone);
  });
});

// Only Account holds sub-categories (docs/specs/007-editor/user-preferences.md); a panel is a section of Panels.
describe('settings sub-categories', () => {
  // Plan has no free canvas: no guides, arrows, element indicators or mouse rows. Its Editor category held only
  // Power user mode's rows, so it went with the mode (docs/specs/007-editor/power-user-mode.md).
  it('has no Editor category', () => {
    expect(SETTINGS_CATEGORIES.map((c) => c.id as string)).not.toContain('editor');
  });

  it('files each panel as a section of Panels, after Panel Opacity', () => {
    expect(SETTINGS_CATEGORIES.filter((c) => c.parent === 'panels')).toEqual([]);
    const panels = SETTINGS_CATEGORIES.find((c) => c.id === 'panels')!;
    expect(panels.rows[0]!.key).toBe('panelOpacity');
    expect([...new Set(panels.rows.slice(1).map((r) => r.section))]).toEqual(['Collaborate']);
    // Their old sub-category ids still land on Panels.
    expect(panels.aliases).toEqual(['collaborate']);
  });

  it('opens every panel section with its Enable switch, on by default', () => {
    const panels = SETTINGS_CATEGORIES.find((c) => c.id === 'panels')!;
    const switches: Record<string, [string, string]> = {
      Collaborate: ['collaboratePanelEnabled', 'Enable Collaborate Panel'],
    };
    for (const [section, [key, label]] of Object.entries(switches)) {
      const row = panels.rows.find((r) => r.section === section)!;
      expect([row.key, row.label]).toEqual([key, label]);
      if (row.kind !== 'toggle') throw new Error(`${key} is not a toggle`);
      expect(row.read({})).toBe(true);
      expect(row.write({}, false)).toEqual({ [key]: false });
    }
  });

  it('offers nested rows only while their parent switch is on', () => {
    const rows = (preferences: UserPreferences) =>
      visibleCategories({ emailEnabled: false, signedIn: false, preferences })
        .find((c) => c.id === 'tours')!
        .rows.map((r) => r.key);
    expect(rows({})).toEqual([
      'planTourSeen',
      'planTourSeen-boards',
      'planTourSeen-card-types',
      'planTourSeen-board-setup',
      'planTourSeen-sheets',
      'planTourSeen-dashboards',
      'formTourSeen',
      'suggestNextApp',
    ]);
    expect(
      rows({
        planTourTracks: ['boards', 'card-types', 'board-setup', 'sheets', 'dashboards'],
      }),
    ).toEqual(['planTourSeen', 'formTourSeen', 'suggestNextApp']);
  });
});
