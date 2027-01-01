import { describeSettingsCatalogue } from '@liveworkspace/editor-suites/settings-catalogue-suite';
import { describe, expect, it } from 'vitest';
import { HELP_ARTICLES } from '@/lib/help-articles';
import { SETTINGS_CATEGORIES, settingsCategoryPath, visibleCategories } from './settings-catalogue';
import { TELEMETRY_TYPE_PATTERN } from '@livehuddle/api-schema';
import type { UserPreferences } from '@/lib/user-preferences';

describeSettingsCatalogue({
  SETTINGS_CATEGORIES,
  visibleCategories,
  settingsCategoryPath,
  HELP_ARTICLES,
  TELEMETRY_TYPE_PATTERN,
  workbenchKeeps: null,
  emailRows: ['notifyDocumentJoin'],
  mouseRows: ['middleMousePan'],
});

const ALL_ROWS = SETTINGS_CATEGORIES.flatMap((c) => c.rows);
const TOGGLES = ALL_ROWS.filter((r) => r.kind === 'toggle');
describe('settings catalogue', () => {
  // The Auto-Attach Arrows setting left livehuddle (Work Tracker #423, part 4): arrows always reattach after a
  // move, and the stored key is left unread.
  it('offers no Auto-Attach Arrows setting', () => {
    const keys = SETTINGS_CATEGORIES.flatMap((c) => c.rows.map((r) => r.key ?? ''));
    expect(keys).not.toContain('autoRebindArrows');
  });

  // docs/specs/007-editor/user-preferences.md "Getting Started": a category of its own, one switch per tour in
  // the order the tours come.
  it('gives the tours a category of their own, a switch each with its own article', () => {
    const tours = SETTINGS_CATEGORIES.find((c) => c.id === 'tours')!;
    expect(tours.rows.map((r) => [r.key, r.kind, r.label, r.helpArticle])).toEqual([
      ['avatarTourSeen', 'toggle', "Receptionist's Welcome", 'avatarTour'],
      // Element tours (docs/specs/007-editor/element-tours.md): one switch per element, linking that element's
      // article; no switch over them all while the Portal is the only one.
      ['elementTour-portal', 'toggle', 'Portal', 'portals'],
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
        ['AvatarTourSeenOff', 'AvatarTourSeenOn'],
        ['PortalTourSeenOff', 'PortalTourSeenOn'],
        ['SuggestionsOn', 'SuggestionsOff'],
      ],
    );
  });

  // The switch over every element went (docs/specs/007-editor/element-tours.md "Remembering runs"): a stored
  // `elementToursSeen` still reads as the Portal taken, and turning Portal on lifts it.
  it('reads a stored switch over them all on the Portal switch', () => {
    const portal = TOGGLES.find((r) => r.key === 'elementTour-portal')!;
    expect(portal.read({ elementToursSeen: true })).toBe(false);
    const again = portal.write({ elementToursSeen: true }, true);
    expect(again.elementToursSeen).toBe(false);
    expect(portal.read(again)).toBe(true);
  });

  it('writes only its own key, so one switch never moves another', () => {
    const before: UserPreferences = { alignmentGuides: false, telemetryEnabled: false };
    const own: Record<string, string[]> = {
      // One element's tour writes the answered list alone (lib/element-tours.ts).
      'elementTour-sankey': ['elementTourKinds'],
      'elementTour-layer-stack': ['elementTourKinds'],
      'elementTour-pyramid': ['elementTourKinds'],
      'elementTour-funnel': ['elementTourKinds'],
      'elementTour-cycle': ['elementTourKinds'],
      'elementTour-hub': ['elementTourKinds'],
      'elementTour-portal': ['elementTourKinds'],
    };
    for (const row of TOGGLES) {
      const after = row.write(before, !row.read(before));
      const changed = Object.keys({ ...before, ...after }).filter(
        (k) => before[k as keyof UserPreferences] !== after[k as keyof UserPreferences],
      );
      expect(changed, row.key).toEqual(own[row.key] ?? [row.key]);
    }
  });

  it('offers the account and the Appearance choice to a signed-in person, whose tokens the Account section draws', () => {
    const categories = visibleCategories({ emailEnabled: true, signedIn: true });
    expect(categories.map((c) => c.id)).toEqual(expect.arrayContaining(['account', 'editor']));
    // The shared panel's Account section makes and revokes them in place; this editor has no pairings to add.
    expect(categories.map((c) => c.id)).not.toContain('tokens');
    const appearance = categories.find((c) => c.id === 'appearance')!;
    expect(appearance.rows.some((r) => r.kind === 'appearance')).toBe(true);
  });
});

// Editor and Panels hold sub-categories (docs/specs/007-editor/user-preferences.md), each its own pane.
describe('settings sub-categories', () => {
  // livehuddle has no presenting (docs/specs/002-project-scope/not-in-livehuddle.md, Work Tracker #423 part 2).
  it('offers no Presenting settings', () => {
    expect(SETTINGS_CATEGORIES.filter((c) => c.parent === 'editor')).toEqual([]);
    const keys = SETTINGS_CATEGORIES.flatMap((c) => c.rows.map((r) => r.key ?? ''));
    expect(keys.filter((k) => k.startsWith('presentation'))).toEqual([]);
  });

  it('keeps every setting that acts in both modes on Editor itself', () => {
    const keys = SETTINGS_CATEGORIES.find((c) => c.id === 'editor')!.rows.map((r) => r.key);
    expect(keys).toEqual(['alignmentGuides', 'unusedImageChoice', 'middleMousePan']);
  });

  it('files each panel as a section of Panels, after Panel Opacity', () => {
    expect(SETTINGS_CATEGORIES.filter((c) => c.parent === 'panels')).toEqual([]);
    const panels = SETTINGS_CATEGORIES.find((c) => c.id === 'panels')!;
    expect(panels.rows[0]!.key).toBe('panelOpacity');
    expect([...new Set(panels.rows.slice(1).map((r) => r.section))]).toEqual(['Collaborate']);
    // Their old sub-category ids still land on Panels.
    expect(panels.aliases).toEqual(['map', 'collaborate']);
  });

  // The Map left livehuddle (docs/specs/002-project-scope/not-in-livehuddle.md "The Map"), and the Collaborate Panel
  // and its switch with comments and actions ("Comments, actions, links and notes"); Collaborate's section keeps the
  // cursor and hearing-ring rows.
  it('offers no Map rows and no Collaborate Panel switch', () => {
    const keys = SETTINGS_CATEGORIES.flatMap((c) => c.rows.map((r) => r.key));
    for (const gone of ['showMinimap', 'mapDimOutside', 'mapSize', 'collaboratePanelEnabled'])
      expect(keys).not.toContain(gone);
    expect(SETTINGS_CATEGORIES.flatMap((c) => c.rows).filter((r) => r.section === 'Map')).toEqual(
      [],
    );
  });
});

describe('email switches livehuddle does without', () => {
  it('offers none for a comment, a mention or an action, which livehuddle does not email about', () => {
    // docs/specs/002-project-scope/not-in-livehuddle.md "Comments, actions, links and notes".
    const rows = visibleCategories({ emailEnabled: true, signedIn: true }).flatMap((c) => c.rows);
    for (const gone of ['notifyComments', 'notifyMentions', 'notifyActionAssigned'])
      expect(rows.map((r) => r.key)).not.toContain(gone);
  });
});
