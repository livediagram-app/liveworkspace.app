import { describeSettingsCatalogue } from '@liveworkspace/editor-suites/settings-catalogue-suite';
import { describe, expect, it } from 'vitest';
import { HELP_ARTICLES } from '@/lib/help-articles';
import { SETTINGS_CATEGORIES, settingsCategoryPath, visibleCategories } from './settings-catalogue';
import { TELEMETRY_TYPE_PATTERN, upgradeLegacyPreferences } from '@livedesign/api-schema';
import { autoRebindArrowsEnabled, type UserPreferences } from '@/lib/user-preferences';

describeSettingsCatalogue({
  SETTINGS_CATEGORIES,
  visibleCategories,
  settingsCategoryPath,
  HELP_ARTICLES,
  TELEMETRY_TYPE_PATTERN,
  workbenchKeeps: 'editor',
  emailRows: ['notifyComments', 'notifyActionAssigned'],
  mouseRows: ['quickAddOnHover', 'middleMousePan'],
});

const ALL_ROWS = SETTINGS_CATEGORIES.flatMap((c) => c.rows);
const TOGGLES = ALL_ROWS.filter((r) => r.kind === 'toggle');
// The switches inside toggle groups (the tours): each its own preference, checked like a toggle row's.
const GROUP_TOGGLES = ALL_ROWS.flatMap((r) => (r.kind === 'toggleGroup' ? r.toggles : []));
const SWITCHES = [...TOGGLES, ...GROUP_TOGGLES];
describe('settings catalogue', () => {
  it("points the logo guide rows at a logo page's Guides button, where they live, not its panel", () => {
    // docs/specs/007-editor/logo-pages.md: the guides moved out of the page panel into the Guides popover.
    // The master switch says so once; the strength and the guides nest under it, so they do not repeat it.
    const editor = SETTINGS_CATEGORIES.find((c) => c.id === 'editor')!;
    expect(editor.rows.find((r) => r.key === 'logoGuides')!.alsoIn).toBe(
      "a logo page's Guides button",
    );
    expect(
      editor.rows
        .filter((r) => r.section === 'Logo Pages' && r.key !== 'logoGuides')
        .map((r) => [r.key, r.parent]),
    ).toEqual([
      ['logoGuideStrength', 'logoGuides'],
      ['logoGuideParts', 'logoGuides'],
    ]);
  });

  it('shows Auto-Attach Arrows in the state the editor actually runs', () => {
    // A fresh profile has the feature OFF; the switch has to say so, or the
    // first click flips a switch that looked on to the off it already was.
    const row = TOGGLES.find((r) => r.key === 'autoRebindArrows')!;
    for (const prefs of [{}, { autoRebindArrows: true }, { autoRebindArrows: false }]) {
      expect(row.read(prefs as UserPreferences)).toBe(autoRebindArrowsEnabled(prefs));
    }
  });

  it("offers where Pages mode's Contents sits, the sidebar until chosen otherwise", () => {
    // docs/specs/007-editor/pages-mode.md "Contents": the sidebar by default, the button by choice, in Editor's Pages
    // section. Pages' old category id still lands on Editor (a remembered category, a `?settings=pages` link).
    expect(SETTINGS_CATEGORIES.some((c) => (c.id as string) === 'pages')).toBe(false);
    const editor = SETTINGS_CATEGORIES.find((c) => c.id === 'editor')!;
    expect(editor.aliases).toEqual(['pages']);
    const row = editor.rows.find((r) => r.key === 'contentsPlacement');
    if (row?.kind !== 'choice') throw new Error('no Contents choice row');
    expect(row.section).toBe('Pages');
    expect(row.label).toBe('Contents');
    expect(row.options.map((o) => [o.id, o.label])).toEqual([
      ['sidebar', 'Sidebar'],
      ['button', 'Button'],
    ]);
    expect(row.read({})).toBe('sidebar');
    expect(row.write({}, 'button')).toEqual({ contentsPlacement: 'button' });
    expect(row.event).toEqual({ category: 'UI', changed: 'ContentsPlacement' });
  });

  it('gives each Pages tour track its own row, named for itself', () => {
    // docs/specs/007-editor/pages-tour.md: each kind of page its own tour, never "Pages Tour".
    const wireframe = SWITCHES.find((r) => r.key === 'pagesTourSeen-wireframe')!;
    const logo = SWITCHES.find((r) => r.key === 'pagesTourSeen-logo')!;
    expect([wireframe.label, logo.label]).toEqual(['Wireframe Tour', 'Logo Tour']);
    expect(wireframe.read({ pagesTourKinds: ['wireframe'] })).toBe(false);
    expect(logo.read({ pagesTourKinds: ['wireframe'] })).toBe(true);
    // On forgets this track alone; off answers it alone.
    expect(wireframe.write({ pagesTourKinds: ['wireframe', 'logo'] }, true)).toEqual({
      pagesTourSeen: false,
      pagesTourKinds: ['logo'],
    });
    expect(logo.write({}, false)).toEqual({ pagesTourSeen: false, pagesTourKinds: ['logo'] });
    expect(wireframe.event.on).toBe('WireframeTourSeenOff');
    expect(logo.event.off).toBe('LogoTourSeenOn');
  });

  it('keeps every track answered for someone who had Power user mode on, so one back on leaves the others', () => {
    // docs/specs/007-editor/power-user-mode.md "What happens to stored preferences": the blob as it is read.
    const power = upgradeLegacyPreferences({ powerUserMode: true, pagesTourSeen: true });
    const wireframe = SWITCHES.find((r) => r.key === 'pagesTourSeen-wireframe')!;
    const logo = SWITCHES.find((r) => r.key === 'pagesTourSeen-logo')!;
    expect(wireframe.read(power)).toBe(false);
    const next = wireframe.write(power, true);
    expect(wireframe.read(next)).toBe(true);
    expect(logo.read(next)).toBe(false);
  });

  // docs/specs/007-editor/user-preferences.md "Getting Started": a category of its own, one switch per tour in
  // the order the tours come.
  it('gives the tours a category of their own, a switch each with its own article', () => {
    const tours = SETTINGS_CATEGORIES.find((c) => c.id === 'tours')!;
    expect(tours.rows.map((r) => [r.key, r.kind, r.label, r.helpArticle])).toEqual([
      // A tour of several tracks: one switch over them all, then each track's own row beneath it.
      ['pagesTourSeen', 'toggle', 'Pages Tours', 'pagesTour'],
      ['pagesTourSeen-wireframe', 'toggle', 'Wireframe Tour', 'pagesTour'],
      ['pagesTourSeen-logo', 'toggle', 'Logo Tour', 'pagesTour'],
      ['pagesTourSeen-photo', 'toggle', 'Photo Tour', 'pagesTour'],
      ['pagesTourSeen-model', 'toggle', '3D Model Tour', 'pagesTour'],
      // Element tours (docs/specs/007-editor/element-tours.md): one switch over them all, then one per element,
      // linking that element's article.
      ['elementToursSeen', 'toggle', 'Show Me on Every Element', undefined],
      ['elementTour-sankey', 'toggle', 'Sankey Diagram', 'sankeyDiagram'],
      ['elementTour-layer-stack', 'toggle', 'Layer Stack', 'conceptGraphics'],
      ['elementTour-pyramid', 'toggle', 'Pyramid', 'conceptGraphics'],
      ['elementTour-funnel', 'toggle', 'Funnel', 'conceptGraphics'],
      ['elementTour-cycle', 'toggle', 'Cycle', 'conceptGraphics'],
      ['elementTour-hub', 'toggle', 'Hub and Spoke', 'conceptGraphics'],
      ['elementTour-onion', 'toggle', 'Onion', 'conceptGraphics'],
      ['elementTour-chevrons', 'toggle', 'Chevrons', 'conceptGraphics'],
      ['elementTour-timeline', 'toggle', 'Timeline', 'conceptGraphics'],
      ['elementTour-chart', 'toggle', 'Chart', 'dataElements'],
      ['elementTour-stack', 'toggle', 'Stack', 'stacks'],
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
        ['PagesTourSeenOff', 'PagesTourSeenOn'],
        ['WireframeTourSeenOff', 'WireframeTourSeenOn'],
        ['LogoTourSeenOff', 'LogoTourSeenOn'],
        ['PhotoTourSeenOff', 'PhotoTourSeenOn'],
        ['ModelTourSeenOff', 'ModelTourSeenOn'],
        ['ElementToursSeenOff', 'ElementToursSeenOn'],
        ['SankeyTourSeenOff', 'SankeyTourSeenOn'],
        ['LayerStackTourSeenOff', 'LayerStackTourSeenOn'],
        ['PyramidTourSeenOff', 'PyramidTourSeenOn'],
        ['FunnelTourSeenOff', 'FunnelTourSeenOn'],
        ['CycleTourSeenOff', 'CycleTourSeenOn'],
        ['HubTourSeenOff', 'HubTourSeenOn'],
        ['OnionTourSeenOff', 'OnionTourSeenOn'],
        ['ChevronsTourSeenOff', 'ChevronsTourSeenOn'],
        ['TimelineTourSeenOff', 'TimelineTourSeenOn'],
        ['ChartTourSeenOff', 'ChartTourSeenOn'],
        ['StackTourSeenOff', 'StackTourSeenOn'],
        ['SuggestionsOn', 'SuggestionsOff'],
      ],
    );
  });

  it('gives every grouped switch telemetry tokens the schema accepts, and a round trip', () => {
    for (const toggle of GROUP_TOGGLES) {
      expect(TELEMETRY_TYPE_PATTERN.test(toggle.event.on), toggle.key).toBe(true);
      expect(TELEMETRY_TYPE_PATTERN.test(toggle.event.off), toggle.key).toBe(true);
      for (const value of [true, false]) {
        expect(toggle.read(toggle.write({}, value)), toggle.key).toBe(value);
      }
    }
  });

  it('writes only its own key, so one switch never moves another', () => {
    const before: UserPreferences = { alignmentGuides: false, telemetryEnabled: false };
    // A tour of several tracks also writes its answered list (lib/tour-tracks.ts).
    const own: Record<string, string[]> = {
      // A tour track's row writes the answered list and clears the tour's single flag (lib/tour-tracks.ts).
      pagesTourSeen: ['pagesTourSeen', 'pagesTourKinds'],
      'pagesTourSeen-wireframe': ['pagesTourSeen', 'pagesTourKinds'],
      'pagesTourSeen-logo': ['pagesTourSeen', 'pagesTourKinds'],
      'pagesTourSeen-photo': ['pagesTourSeen', 'pagesTourKinds'],
      'pagesTourSeen-model': ['pagesTourSeen', 'pagesTourKinds'],
      elementToursSeen: ['elementToursSeen', 'elementTourKinds'],
      // One element's tour writes the answered list alone (lib/element-tours.ts).
      'elementTour-sankey': ['elementTourKinds'],
      'elementTour-layer-stack': ['elementTourKinds'],
      'elementTour-pyramid': ['elementTourKinds'],
      'elementTour-funnel': ['elementTourKinds'],
      'elementTour-cycle': ['elementTourKinds'],
      'elementTour-hub': ['elementTourKinds'],
      'elementTour-onion': ['elementTourKinds'],
      'elementTour-timeline': ['elementTourKinds'],
      'elementTour-chevrons': ['elementTourKinds'],
      'elementTour-chart': ['elementTourKinds'],
      'elementTour-stack': ['elementTourKinds'],
    };
    for (const row of TOGGLES) {
      const after = row.write(before, !row.read(before));
      const changed = Object.keys({ ...before, ...after }).filter(
        (k) => before[k as keyof UserPreferences] !== after[k as keyof UserPreferences],
      );
      expect(changed, row.key).toEqual(own[row.key] ?? [row.key]);
    }
  });

  // docs/specs/007-editor/pages-tour.md "Where it appears": one switch over every page kind's track.
  it('gives each kind of page its own tour row, turned back on alone', () => {
    // docs/specs/007-editor/pages-tour.md: Wireframe Tour, Logo Tour.
    const wireframe = TOGGLES.find((r) => r.key === 'pagesTourSeen-wireframe')!;
    const logo = TOGGLES.find((r) => r.key === 'pagesTourSeen-logo')!;
    const seen: UserPreferences = { pagesTourKinds: ['wireframe', 'logo'] };
    expect(wireframe.read(seen)).toBe(false);
    const next = wireframe.write(seen, true);
    expect(next).toEqual({
      pagesTourSeen: false,
      pagesTourKinds: ['logo'],
    });
    expect(wireframe.read(next)).toBe(true);
    expect(logo.read(next)).toBe(false);
  });
});

// Panels and Account hold sub-categories; Editor holds none (docs/specs/007-editor/user-preferences.md).
describe('settings sub-categories', () => {
  // Presenting left with slide decks (docs/specs/012-collaboration/presentation-mode.md).
  it('nests nothing under Editor, and has no Presenting', () => {
    expect(SETTINGS_CATEGORIES.filter((c) => c.parent === 'editor')).toEqual([]);
    expect(SETTINGS_CATEGORIES.some((c) => (c.id as string) === 'presenting')).toBe(false);
  });

  it("keeps Editor's settings on Editor, Pages mode's own in its Pages and Logo Pages sections", () => {
    const rows = SETTINGS_CATEGORIES.find((c) => c.id === 'editor')!.rows;
    expect(rows.map((r) => [r.key, r.section])).toEqual([
      ['alignmentGuides', 'Canvas'],
      ['autoRebindArrows', 'Canvas'],
      ['elementIndicatorStyle', 'Canvas'],
      ['unusedImageChoice', 'Canvas'],
      ['quickAddOnHover', 'Mouse'],
      ['middleMousePan', 'Mouse'],
      ['contentsPlacement', 'Pages'],
      ['logoGuides', 'Logo Pages'],
      ['logoGuideStrength', 'Logo Pages'],
      ['logoGuideParts', 'Logo Pages'],
    ]);
  });

  it('files each panel as a section of Panels, after Panel Opacity', () => {
    expect(SETTINGS_CATEGORIES.filter((c) => c.parent === 'panels')).toEqual([]);
    const panels = SETTINGS_CATEGORIES.find((c) => c.id === 'panels')!;
    expect(panels.rows[0]!.key).toBe('panelOpacity');
    expect([...new Set(panels.rows.slice(1).map((r) => r.section))]).toEqual([
      'Quick Style',
      'Map',
      'Collaborate',
    ]);
    // Their old sub-category ids still land on Panels, the retired Layers panel's too
    // (docs/specs/006-design/layers.md "Retired: the Layers panel").
    expect(panels.aliases).toEqual(['layers', 'quickStyle', 'map', 'collaborate']);
  });

  it('opens every panel section with its Enable switch, on by default', () => {
    const panels = SETTINGS_CATEGORIES.find((c) => c.id === 'panels')!;
    const switches: Record<string, [string, string]> = {
      'Quick Style': ['quickStylePanelEnabled', 'Enable Quick Style Sidebar'],
      Map: ['showMinimap', 'Enable Map'],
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

  it("offers a panel's other rows only while its Enable switch is on", () => {
    const rows = (section: string, preferences: UserPreferences) =>
      visibleCategories({ emailEnabled: false, signedIn: false, preferences })
        .find((c) => c.id === 'panels')!
        .rows.filter((r) => r.section === section)
        .map((r) => r.key);
    expect(rows('Map', { showMinimap: false })).toEqual(['showMinimap']);
    expect(rows('Map', {})).toEqual(['showMinimap', 'mapDimOutside', 'mapSize']);
  });
});
