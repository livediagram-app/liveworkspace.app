import { describeSettingsCatalogue } from '@liveworkspace/editor-suites/settings-catalogue-suite';
import { describe, expect, it } from 'vitest';
import { HELP_ARTICLES } from '@/lib/help-articles';
import { SETTINGS_CATEGORIES, settingsCategoryPath, visibleCategories } from './settings-catalogue';
import { TELEMETRY_TYPE_PATTERN } from '@livesites/api-schema';
import type { UserPreferences } from '@/lib/user-preferences';

describeSettingsCatalogue({
  SETTINGS_CATEGORIES,
  visibleCategories,
  settingsCategoryPath,
  HELP_ARTICLES,
  TELEMETRY_TYPE_PATTERN,
  workbenchKeeps: 'editor',
  emailRows: ['notifyComments', 'notifyActionAssigned'],
  mouseRows: ['middleMousePan'],
});

const ALL_ROWS = SETTINGS_CATEGORIES.flatMap((c) => c.rows);
const TOGGLES = ALL_ROWS.filter((r) => r.kind === 'toggle');
describe('settings catalogue', () => {
  it("still lands Pages' old category id on Editor", () => {
    // Pages was its own category until its rows joined Editor: a remembered category or a `?settings=pages` link
    // still opens Editor, though a site tab offers none of the fork's Pages rows.
    expect(SETTINGS_CATEGORIES.some((c) => (c.id as string) === 'pages')).toBe(false);
    expect(SETTINGS_CATEGORIES.find((c) => c.id === 'editor')!.aliases).toEqual(['pages']);
  });

  it('offers none of the fork rows a site tab has nothing for', () => {
    // A site tab has no canvas tools, elements, Pages-mode Contents, Map, Quick Style or tours, so none of these rows.
    const removed = [
      'alignmentGuides',
      'autoRebindArrows',
      'elementIndicatorStyle',
      'unusedImageChoice',
      'quickAddOnHover',
      'contentsPlacement',
      'quickStylePanelEnabled',
      'showMinimap',
      'mapDimOutside',
      'mapSize',
      'highlightPeerChanges',
      'pagesTourSeen',
      'elementToursSeen',
    ];
    const keys = ALL_ROWS.map((r) => r.key);
    for (const key of removed) expect(keys, key).not.toContain(key);
  });

  // docs/specs/007-editor/user-preferences.md "Getting Started": livesites has no tours, so it holds Suggest Other Apps
  // alone, with no tour section or note.
  it('keeps Getting Started to Suggest Other Apps, tracked as it always has', () => {
    const tours = SETTINGS_CATEGORIES.find((c) => c.id === 'tours')!;
    expect(tours.label).toBe('Getting Started');
    expect(tours.rows.map((r) => [r.key, r.kind, r.label])).toEqual([
      ['suggestNextApp', 'toggle', 'Suggest Other Apps'],
    ]);
    const row = tours.rows[0]!;
    if (row.kind !== 'toggle') throw new Error('Suggest Other Apps is not a toggle');
    expect([row.event.on, row.event.off]).toEqual(['SuggestionsOn', 'SuggestionsOff']);
    expect(tours.sectionNotes).toBeUndefined();
  });

  it('writes only its own key, so one switch never moves another', () => {
    const before: UserPreferences = { middleMousePan: false, telemetryEnabled: false };
    for (const row of TOGGLES) {
      const after = row.write(before, !row.read(before));
      const changed = Object.keys({ ...before, ...after }).filter(
        (k) => before[k as keyof UserPreferences] !== after[k as keyof UserPreferences],
      );
      expect(changed, row.key).toEqual([row.key]);
    }
  });
});

// Panels and Account hold sub-categories; Editor holds none (docs/specs/007-editor/user-preferences.md).
describe('settings sub-categories', () => {
  // Presenting left with slide decks (docs/specs/012-collaboration/presentation-mode.md).
  it('nests nothing under Editor, and has no Presenting', () => {
    expect(SETTINGS_CATEGORIES.filter((c) => c.parent === 'editor')).toEqual([]);
    expect(SETTINGS_CATEGORIES.some((c) => (c.id as string) === 'presenting')).toBe(false);
  });

  it("keeps Editor to the mouse's pan, the one editor row a site tab uses", () => {
    const rows = SETTINGS_CATEGORIES.find((c) => c.id === 'editor')!.rows;
    expect(rows.map((r) => [r.key, r.section])).toEqual([['middleMousePan', 'Mouse']]);
  });

  it('files each panel as a section of Panels, after Panel Opacity', () => {
    expect(SETTINGS_CATEGORIES.filter((c) => c.parent === 'panels')).toEqual([]);
    const panels = SETTINGS_CATEGORIES.find((c) => c.id === 'panels')!;
    expect(panels.rows[0]!.key).toBe('panelOpacity');
    expect(panels.rows.slice(1).map((r) => [r.key, r.section])).toEqual([
      ['collaboratePanelEnabled', 'Collaborate'],
      ['hideCursors', 'Collaborate'],
    ]);
    // Their old sub-category ids still land on Panels, the retired Layers panel's too
    // (docs/specs/006-site/layers.md "Retired: the Layers panel").
    expect(panels.aliases).toEqual(['layers', 'quickStyle', 'map', 'collaborate']);
  });

  it('opens the Collaborate section with its Enable switch, on by default', () => {
    const panels = SETTINGS_CATEGORIES.find((c) => c.id === 'panels')!;
    const row = panels.rows.find((r) => r.section === 'Collaborate')!;
    expect([row.key, row.label]).toEqual(['collaboratePanelEnabled', 'Enable Collaborate Panel']);
    if (row.kind !== 'toggle') throw new Error('collaboratePanelEnabled is not a toggle');
    expect(row.read({})).toBe(true);
    expect(row.write({}, false)).toEqual({ collaboratePanelEnabled: false });
  });
});
