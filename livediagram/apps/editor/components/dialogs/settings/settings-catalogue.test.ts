import { describeSettingsCatalogue } from '@liveworkspace/editor-suites/settings-catalogue-suite';
import { describe, expect, it } from 'vitest';
import { HELP_ARTICLES } from '@/lib/help-articles';
import { SETTINGS_CATEGORIES, settingsCategoryPath, visibleCategories } from './settings-catalogue';
import { TELEMETRY_TYPE_PATTERN } from '@livediagram/api-schema';
import { autoRebindArrowsEnabled, type UserPreferences } from '@/lib/user-preferences';

describeSettingsCatalogue({
  SETTINGS_CATEGORIES,
  visibleCategories,
  settingsCategoryPath,
  HELP_ARTICLES,
  TELEMETRY_TYPE_PATTERN,
  workbenchKeeps: 'editor',
  emailRows: ['notifyComments'],
  mouseRows: ['quickAddOnHover', 'middleMousePan'],
});

const ALL_ROWS = SETTINGS_CATEGORIES.flatMap((c) => c.rows);
const TOGGLES = ALL_ROWS.filter((r) => r.kind === 'toggle');
const SWITCHES = TOGGLES;
describe('settings catalogue', () => {
  it('shows Auto-Attach Arrows in the state the editor actually runs', () => {
    // A fresh profile has the feature OFF; the switch has to say so, or the
    // first click flips a switch that looked on to the off it already was.
    const row = TOGGLES.find((r) => r.key === 'autoRebindArrows')!;
    for (const prefs of [{}, { autoRebindArrows: true }, { autoRebindArrows: false }]) {
      expect(row.read(prefs as UserPreferences)).toBe(autoRebindArrowsEnabled(prefs));
    }
  });

  it("offers the Draw mode dock position in Editor's Draw section", () => {
    // docs/specs/023-draw-mode/draw-mode.md "Where the dock sits": top by default, bottom by choice;
    // the section says Draw, as the mode switch does (docs/specs/007-editor/editor-modes.md
    // "Naming in the interface").
    expect(SETTINGS_CATEGORIES.some((c) => (c.id as string) === 'draw')).toBe(false);
    const editor = SETTINGS_CATEGORIES.find((c) => c.id === 'editor')!;
    expect(settingsCategoryPath(editor)).toBe('Editor');
    // Draw's old category id still lands on Editor (a remembered category, a `?settings=draw` link).
    expect(editor.aliases).toEqual(['draw']);
    const row = editor.rows.find((r) => r.key === 'whiteboardDockPosition');
    if (row?.kind !== 'choice') throw new Error('no Dock Position choice row');
    expect(row.section).toBe('Draw');
    expect(row.keywords).toContain('draw mode');
    expect(row.keywords).toContain('whiteboard');
    expect(row.helpArticle).toBe('drawMode');
    expect(row.label).toBe('Dock Position');
    expect(row.options.map((o) => [o.id, o.label])).toEqual([
      ['top', 'Top'],
      ['bottom', 'Bottom'],
    ]);
    expect(row.read({})).toBe('top');
    expect(row.write({}, 'bottom')).toEqual({ whiteboardDockPosition: 'bottom' });
    expect(row.event).toEqual({ category: 'UI', changed: 'WhiteboardDockPosition' });
  });

  // docs/specs/007-editor/watch-it-built.md "Settings": a mode's switch is on while any of its topics is owed. Off
  // takes them all, on offers them all again. Getting this backwards would re-offer every topic to everyone who has
  // taken them, so both directions are pinned.
  it("turns each mode's Watch It Built switch on while any of its topics is owed", () => {
    const row = SWITCHES.find((r) => r.key === 'tourSeen')!;
    expect(row.read({})).toBe(true);
    // The first Watch It Built counts as The Basics only; the rest are still owed.
    expect(row.read({ tourSeen: true })).toBe(true);
    const all = ['diagram-basics', 'diagram-look', 'diagram-shape', 'diagram-find', 'diagram-tidy'];
    expect(row.read({ watchTopics: all })).toBe(false);
    expect(row.write({}, false).watchTopics).toEqual(all);
    const again = row.write({ tourSeen: true, watchTopics: [...all, 'draw-sketch'] }, true);
    expect(again.watchTopics).toEqual(['draw-sketch']);
    expect(again.tourSeen).toBe(false);
    // The tokens still describe the old preference, so the dashboard series keeps its meaning.
    expect(row.event.on).toBe('TourSeenOff');
    expect(row.event.off).toBe('TourSeenOn');
  });

  it('gives each topic its own switch, nested under its mode', () => {
    const row = SWITCHES.find((r) => r.key === 'watchTopic-workshop-run')!;
    expect(row.parent).toBe('workshopTourSeen');
    expect(row.read({})).toBe(true);
    expect(row.read({ watchTopics: ['workshop-run'] })).toBe(false);
    expect(row.write({}, false).watchTopics).toEqual(['workshop-run']);
    expect(row.write({ watchTopics: ['workshop-run', 'draw-pens'] }, true).watchTopics).toEqual([
      'draw-pens',
    ]);
    const basics = SWITCHES.find((r) => r.key === 'watchTopic-diagram-basics')!;
    expect(basics.read({ tourSeen: true })).toBe(false);
    expect(basics.write({ tourSeen: true }, true).tourSeen).toBe(false);
  });

  // docs/specs/007-editor/watch-it-built.md "Settings": a topic's switch is how one topic is offered again, so it stays
  // offered when every topic is taken and the mode's switch reads off. Show Me's kinds likewise
  // (element-tours.md "Settings"). A panel's rows still follow its Enable switch.
  it("keeps a tour's nested switches offered while the tour's own switch is off", () => {
    const all = ['diagram-basics', 'diagram-look', 'diagram-shape', 'diagram-find', 'diagram-tidy'];
    const rowsOf = (preferences: UserPreferences) =>
      visibleCategories({ emailEnabled: false, signedIn: false, preferences }).flatMap((c) =>
        c.rows.map((r) => r.key),
      );
    const taken = rowsOf({ watchTopics: all, elementToursSeen: true });
    for (const id of all) expect(taken).toContain(`watchTopic-${id}`);
    expect(taken.some((k) => k.startsWith('elementTour-'))).toBe(true);
    const panel = SWITCHES.find(
      (r) => r.parent && r.parent !== 'elementToursSeen' && !r.key.startsWith('watchTopic-'),
    )!;
    const parent = SWITCHES.find((r) => r.key === panel.parent)!;
    const off = parent.write({}, false);
    expect(rowsOf(off)).not.toContain(panel.key);
  });

  // docs/specs/007-editor/user-preferences.md "Getting Started": a category of its own, one switch per tour in
  // the order the tours come.
  it('gives the tours a category of their own, a switch each with its own article', () => {
    const tours = SETTINGS_CATEGORIES.find((c) => c.id === 'tours')!;
    expect(tours.rows.map((r) => [r.key, r.kind, r.label, r.helpArticle])).toEqual([
      // Watch It Built: a switch per mode, then one per topic (lib/replay/curriculum.ts).
      ['tourSeen', 'toggle', 'Watch It Built', 'diagramTour'],
      ['watchTopic-diagram-basics', 'toggle', 'The Basics', 'diagramTour'],
      ['watchTopic-diagram-look', 'toggle', 'Look and Feel', 'diagramTour'],
      ['watchTopic-diagram-shape', 'toggle', 'Style a Shape', 'diagramTour'],
      ['watchTopic-diagram-find', 'toggle', 'Find Anything', 'diagramTour'],
      ['watchTopic-diagram-tidy', 'toggle', 'Tidy', 'diagramTour'],
      ['drawTourSeen', 'toggle', 'Watch It Built in Draw', 'drawTour'],
      ['watchTopic-draw-sketch', 'toggle', 'Sketch', 'drawTour'],
      ['watchTopic-draw-recognition', 'toggle', 'Shape Recognition', 'drawTour'],
      ['watchTopic-draw-pens', 'toggle', 'Pens and Colours', 'drawTour'],
      ['watchTopic-draw-shapes', 'toggle', 'Shapes and Stickies', 'drawTour'],
      ['watchTopic-draw-board', 'toggle', 'Erase and Board', 'drawTour'],
      ['workshopTourSeen', 'toggle', 'Watch It Built in Workshop', 'workshopTour'],
      ['watchTopic-workshop-ask', 'toggle', 'Ask the Room', 'workshopTour'],
      ['watchTopic-workshop-stickies', 'toggle', 'Stickies and Stickers', 'workshopTour'],
      ['watchTopic-workshop-reveal', 'toggle', 'Reactions and Reveals', 'workshopTour'],
      ['watchTopic-workshop-run', 'toggle', 'Run the Room', 'workshopTour'],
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
      ['elementTour-mind-node', 'toggle', 'Mind Map', 'mindMaps'],
      ['elementTour-flowchart', 'toggle', 'Flowchart', 'flowcharts'],
      ['elementTour-org-chart', 'toggle', 'Org Chart', 'orgCharts'],
      ['elementTour-sequence', 'toggle', 'Sequence', 'sequenceDiagram'],
      ['elementTour-chart', 'toggle', 'Chart', 'dataElements'],
      ['elementTour-stack', 'toggle', 'Stack', 'stacks'],
      ['elementTour-entity', 'toggle', 'Entity', 'entities'],
      ['elementTour-lane', 'toggle', 'Lane', 'lanes'],
      ['elementTour-boundary', 'toggle', 'Boundary', 'boundaries'],
      ['elementTour-diagram-key', 'toggle', 'Diagram Key', 'diagramKeys'],
      // Suggest Other Apps, the one switch over every app's suggestions.
      ['suggestNextApp', 'toggle', 'Suggest Other Apps', undefined],
    ]);
    // The Avatar Tour's Offer Again section went with Avatar mode (docs/specs/009-elements/retired-elements.md).
    expect(tours.sectionNotes?.['Offer Again']).toBeUndefined();
    const accessibility = SETTINGS_CATEGORIES.find((c) => c.id === 'accessibility')!;
    expect(accessibility.rows.some((r) => r.key.toLowerCase().includes('tour'))).toBe(false);
  });

  it('tracks each tour switch against its preference, as it always has', () => {
    const tours = SETTINGS_CATEGORIES.find((c) => c.id === 'tours')!;
    expect(tours.rows.map((r) => (r.kind === 'toggle' ? [r.event.on, r.event.off] : null))).toEqual(
      [
        ['TourSeenOff', 'TourSeenOn'],
        ['WatchBasicsSeenOff', 'WatchBasicsSeenOn'],
        ['WatchLookSeenOff', 'WatchLookSeenOn'],
        ['WatchShapeSeenOff', 'WatchShapeSeenOn'],
        ['WatchFindSeenOff', 'WatchFindSeenOn'],
        ['WatchTidySeenOff', 'WatchTidySeenOn'],
        ['DrawTourSeenOff', 'DrawTourSeenOn'],
        ['WatchDrawSketchSeenOff', 'WatchDrawSketchSeenOn'],
        ['WatchDrawRecognitionSeenOff', 'WatchDrawRecognitionSeenOn'],
        ['WatchDrawPensSeenOff', 'WatchDrawPensSeenOn'],
        ['WatchDrawShapesSeenOff', 'WatchDrawShapesSeenOn'],
        ['WatchDrawBoardSeenOff', 'WatchDrawBoardSeenOn'],
        ['WorkshopTourSeenOff', 'WorkshopTourSeenOn'],
        ['WatchWorkshopAskSeenOff', 'WatchWorkshopAskSeenOn'],
        ['WatchWorkshopStickiesSeenOff', 'WatchWorkshopStickiesSeenOn'],
        ['WatchWorkshopRevealSeenOff', 'WatchWorkshopRevealSeenOn'],
        ['WatchWorkshopRunSeenOff', 'WatchWorkshopRunSeenOn'],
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
        ['MindMapTourSeenOff', 'MindMapTourSeenOn'],
        ['FlowchartTourSeenOff', 'FlowchartTourSeenOn'],
        ['OrgChartTourSeenOff', 'OrgChartTourSeenOn'],
        ['SequenceTourSeenOff', 'SequenceTourSeenOn'],
        ['ChartTourSeenOff', 'ChartTourSeenOn'],
        ['StackTourSeenOff', 'StackTourSeenOn'],
        ['EntityTourSeenOff', 'EntityTourSeenOn'],
        ['LaneTourSeenOff', 'LaneTourSeenOn'],
        ['BoundaryTourSeenOff', 'BoundaryTourSeenOn'],
        ['DiagramKeyTourSeenOff', 'DiagramKeyTourSeenOn'],
        // Suggest Other Apps (liveworkspace/docs/specs/016-notifications/suggestions.md), not a tour: on is on.
        ['SuggestionsOn', 'SuggestionsOff'],
      ],
    );
  });

  it('writes only its own key, so one switch never moves another', () => {
    const before: UserPreferences = { alignmentGuides: false, telemetryEnabled: false };
    // A tour of several tracks also writes its answered list (lib/tour-tracks.ts).
    const own: Record<string, string[]> = {
      // Watch It Built's switches write the taken list alone (lib/watch-topics.ts).
      tourSeen: ['watchTopics'],
      'watchTopic-diagram-basics': ['watchTopics'],
      'watchTopic-diagram-look': ['watchTopics'],
      'watchTopic-diagram-shape': ['watchTopics'],
      'watchTopic-diagram-find': ['watchTopics'],
      'watchTopic-diagram-tidy': ['watchTopics'],
      drawTourSeen: ['watchTopics'],
      'watchTopic-draw-sketch': ['watchTopics'],
      'watchTopic-draw-recognition': ['watchTopics'],
      'watchTopic-draw-pens': ['watchTopics'],
      'watchTopic-draw-shapes': ['watchTopics'],
      'watchTopic-draw-board': ['watchTopics'],
      workshopTourSeen: ['watchTopics'],
      'watchTopic-workshop-ask': ['watchTopics'],
      'watchTopic-workshop-stickies': ['watchTopics'],
      'watchTopic-workshop-reveal': ['watchTopics'],
      'watchTopic-workshop-run': ['watchTopics'],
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
      'elementTour-mind-node': ['elementTourKinds'],
      'elementTour-flowchart': ['elementTourKinds'],
      'elementTour-org-chart': ['elementTourKinds'],
      'elementTour-sequence': ['elementTourKinds'],
      'elementTour-chart': ['elementTourKinds'],
      'elementTour-stack': ['elementTourKinds'],
      'elementTour-entity': ['elementTourKinds'],
      'elementTour-lane': ['elementTourKinds'],
      'elementTour-boundary': ['elementTourKinds'],
      'elementTour-diagram-key': ['elementTourKinds'],
    };
    for (const row of TOGGLES) {
      const after = row.write(before, !row.read(before));
      const changed = Object.keys({ ...before, ...after }).filter(
        (k) => before[k as keyof UserPreferences] !== after[k as keyof UserPreferences],
      );
      // A presenter switch writes the one `presentation` object (lib/presentation-config).
      const presenting = row.key.startsWith('presentation-') ? ['presentation'] : undefined;
      expect(changed, row.key).toEqual(own[row.key] ?? presenting ?? [row.key]);
    }
  });
});

// Panels and Account hold sub-categories; Editor holds none (docs/specs/007-editor/user-preferences.md), each its own pane.
describe('settings sub-categories', () => {
  it('nests nothing under Editor, and puts Presenting, a category of its own, right after it', () => {
    const ids = SETTINGS_CATEGORIES.map((c) => c.id);
    expect(SETTINGS_CATEGORIES.filter((c) => c.parent === 'editor')).toEqual([]);
    const presenting = SETTINGS_CATEGORIES.find((c) => c.id === 'presenting')!;
    expect(presenting.parent).toBeUndefined();
    expect(ids[ids.indexOf('editor') + 1]).toBe('presenting');
  });

  it("keeps Editor's settings on Editor, Draw mode's own in its Draw section", () => {
    const rows = SETTINGS_CATEGORIES.find((c) => c.id === 'editor')!.rows;
    expect(rows.map((r) => [r.key, r.section])).toEqual([
      ['alignmentGuides', 'Canvas'],
      ['autoRebindArrows', 'Canvas'],
      ['elementIndicatorStyle', 'Canvas'],
      ['unusedImageChoice', 'Canvas'],
      ['quickAddOnHover', 'Mouse'],
      ['middleMousePan', 'Mouse'],
      ['whiteboardDockPosition', 'Draw'],
    ]);
  });

  it('files each panel as a section of Panels, after Panel Opacity', () => {
    expect(SETTINGS_CATEGORIES.filter((c) => c.parent === 'panels')).toEqual([]);
    const panels = SETTINGS_CATEGORIES.find((c) => c.id === 'panels')!;
    expect(panels.rows[0]!.key).toBe('panelOpacity');
    expect([...new Set(panels.rows.slice(1).map((r) => r.section))]).toEqual([
      'Layers',
      'Quick Style',
      'Map',
      'Collaborate',
    ]);
    // Their old sub-category ids still land on Panels.
    expect(panels.aliases).toEqual(['layers', 'quickStyle', 'map', 'collaborate']);
  });

  it('opens every panel section with its Enable switch, on by default', () => {
    const panels = SETTINGS_CATEGORIES.find((c) => c.id === 'panels')!;
    const switches: Record<string, [string, string]> = {
      Layers: ['layersPanelEnabled', 'Enable Layers Panel'],
      'Quick Style': ['quickStylePanelEnabled', 'Enable Quick Style Panel'],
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
    expect(rows('Layers', {})).toEqual([
      'layersPanelEnabled',
      'layersShowPreview',
      'layersShowCount',
      'layerHoverPreview',
    ]);
    expect(rows('Layers', { layersPanelEnabled: false })).toEqual(['layersPanelEnabled']);
    expect(rows('Map', { showMinimap: false })).toEqual(['showMinimap']);
    expect(rows('Map', {})).toEqual(['showMinimap', 'mapDimOutside', 'mapSize']);
  });
});
