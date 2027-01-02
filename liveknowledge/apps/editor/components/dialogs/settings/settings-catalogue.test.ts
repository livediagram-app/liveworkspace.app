import { describeSettingsCatalogue } from '@liveworkspace/editor-suites/settings-catalogue-suite';
import { describe, expect, it } from 'vitest';
import { HELP_ARTICLES } from '@/lib/help-articles';
import { SETTINGS_CATEGORIES, settingsCategoryPath, visibleCategories } from './settings-catalogue';
import { TELEMETRY_TYPE_PATTERN } from '@liveknowledge/api-schema';
import type { UserPreferences } from '@/lib/user-preferences';

describeSettingsCatalogue({
  SETTINGS_CATEGORIES,
  visibleCategories,
  settingsCategoryPath,
  HELP_ARTICLES,
  TELEMETRY_TYPE_PATTERN,
  workbenchKeeps: 'appearance',
  emailRows: ['notifyComments'],
  mouseRows: null,
});

const ALL_ROWS = SETTINGS_CATEGORIES.flatMap((c) => c.rows);
const TOGGLES = ALL_ROWS.filter((r) => r.kind === 'toggle');
// The switches inside toggle groups (the tours): each its own preference, checked like a toggle row's.
const GROUP_TOGGLES = ALL_ROWS.flatMap((r) => (r.kind === 'toggleGroup' ? r.toggles : []));
describe('settings catalogue', () => {
  // A knowledgebase page is writing, so Settings offers none of a free canvas's rows
  // (docs/specs/007-editor/user-preferences.md "What liveknowledge offers").
  it('offers no canvas-only row or category', () => {
    const keys = ALL_ROWS.map((r) => r.key);
    for (const key of [
      'alignmentGuides',
      'autoRebindArrows',
      'elementIndicatorStyle',
      'quickAddOnHover',
      'quickStylePanelEnabled',
      'collaboratePanelEnabled',
    ]) {
      expect(keys, key).not.toContain(key);
    }
    expect(SETTINGS_CATEGORIES.map((c) => c.id)).not.toContain('editor');
  });

  // docs/specs/030-knowledgebase/page-surface.md "What a page no longer has": a setting for something liveknowledge
  // does not have is not offered. No Pages tours (one kind of page, no Pages tour), no Map and no Middle-Mouse Pan
  // (a knowledgebase page neither zooms nor pans).
  it('offers no row for what liveknowledge does not have', () => {
    const keys = SETTINGS_CATEGORIES.flatMap((c) => c.rows).map((r) => r.key);
    for (const gone of [
      'pagesTourSeen',
      'pagesTourSeen-slide',
      'pagesTourSeen-infographic',
      'pagesTourSeen-article',
      'elementToursSeen',
      'elementTour-sankey',
      'showMinimap',
      'mapDimOutside',
      'mapSize',
      'middleMousePan',
    ])
      expect(keys, gone).not.toContain(gone);
    const words = SETTINGS_CATEGORIES.flatMap((c) => c.rows)
      .map((r) => `${r.label} ${'section' in r ? (r.section ?? '') : ''}`)
      .join(' | ');
    expect(words).not.toMatch(
      /\bMap\b|Pages Tour|Slides Tour|Infographic Tour|Article Tour|Middle-Mouse|Show Me|Sankey|Pyramid/,
    );
  });

  // docs/specs/007-editor/knowledge-tours.md "Settings": a category of its own, one switch over every Learn tour,
  // then one per tour in the list's order, each linking its help article. No element tour and no Pages tour.
  it('gives the tours a category of their own, a switch each with its own article', () => {
    const tours = SETTINGS_CATEGORIES.find((c) => c.id === 'tours')!;
    expect(tours.rows.map((r) => [r.key, r.kind, r.label, r.helpArticle])).toEqual([
      ['knowledgeToursSeen', 'toggle', 'Learn Tours', undefined],
      ['knowledgeTour-first-page', 'toggle', 'Your First Page', 'firstPage'],
      ['knowledgeTour-organise', 'toggle', 'Organise Your Knowledgebase', 'pageTree'],
      ['knowledgeTour-trust', 'toggle', 'Trust a Page', 'verifying'],
      ['knowledgeTour-ask', 'toggle', 'Ask Your Knowledgebase', 'ask'],
      ['knowledgeTour-connect', 'toggle', 'Connect an AI Agent', 'connectAiTool'],
      ['knowledgeTour-share', 'toggle', 'Share and Work Together', 'sharing'],
      ['suggestNextApp', 'toggle', 'Suggest Other Apps', undefined],
    ]);
    // One shared explanation under the section heading, not one per row.
    expect(tours.sectionNotes?.['Offer Again']?.note).toMatch(/Learn in the bottom bar/);
    expect(tours.collapsedSections ?? []).toEqual([]);
    const accessibility = SETTINGS_CATEGORIES.find((c) => c.id === 'accessibility')!;
    expect(accessibility.rows.some((r) => r.key.toLowerCase().includes('tour'))).toBe(false);
  });

  // The master switch takes every tour, or forgets every record; a tour's own switch takes or forgets only it.
  it('takes and offers again each tour, and all of them at once', () => {
    const tours = SETTINGS_CATEGORIES.find((c) => c.id === 'tours')!;
    const toggle = (key: string) => {
      const row = tours.rows.find((r) => r.key === key)!;
      if (row.kind !== 'toggle') throw new Error(key);
      return row;
    };
    const all = toggle('knowledgeToursSeen');
    const trust = toggle('knowledgeTour-trust');
    expect(all.read({})).toBe(true);
    const none = all.write({}, false);
    expect(all.read(none)).toBe(false);
    expect(trust.read(none)).toBe(false);
    // Trust offered again out of all taken: only it comes back.
    const back = trust.write(none, true);
    expect(trust.read(back)).toBe(true);
    expect(toggle('knowledgeTour-ask').read(back)).toBe(false);
    expect(all.read(back)).toBe(true);
    const taken = trust.write({}, false);
    expect(trust.read(taken)).toBe(false);
    expect(toggle('knowledgeTour-ask').read(taken)).toBe(true);
    expect(all.read(all.write(none, true))).toBe(true);
    expect(trust.read(all.write(none, true))).toBe(true);
  });

  it('tracks each tour switch against its preference, as it always has', () => {
    const tours = SETTINGS_CATEGORIES.find((c) => c.id === 'tours')!;
    expect(tours.rows.map((r) => (r.kind === 'toggle' ? [r.event.on, r.event.off] : null))).toEqual(
      [
        ['KnowledgeToursSeenOff', 'KnowledgeToursSeenOn'],
        ['FirstPageTourSeenOff', 'FirstPageTourSeenOn'],
        ['OrganiseTourSeenOff', 'OrganiseTourSeenOn'],
        ['TrustTourSeenOff', 'TrustTourSeenOn'],
        ['AskTourSeenOff', 'AskTourSeenOn'],
        ['ConnectTourSeenOff', 'ConnectTourSeenOn'],
        ['WorkTogetherTourSeenOff', 'WorkTogetherTourSeenOn'],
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
    const before: UserPreferences = { reduceMotion: true, telemetryEnabled: false };
    // A tour of several tracks also writes its answered list (lib/tour-tracks.ts).
    const own: Record<string, string[]> = {
      knowledgeToursSeen: ['knowledgeToursSeen', 'knowledgeTours'],
      // One tour's switch writes the taken list alone (lib/knowledge-tours.ts).
      ...Object.fromEntries(
        ['first-page', 'organise', 'trust', 'ask', 'connect', 'share'].map((id) => [
          `knowledgeTour-${id}`,
          ['knowledgeTours'],
        ]),
      ),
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

// Account holds sub-categories; Panels holds sections (docs/specs/007-editor/user-preferences.md).
describe('settings sub-categories', () => {
  it("keeps Panel Opacity, then Collaborate with Hide Cursors and Highlight Others' Changes, in Panels", () => {
    expect(SETTINGS_CATEGORIES.filter((c) => c.parent === 'panels')).toEqual([]);
    const panels = SETTINGS_CATEGORIES.find((c) => c.id === 'panels')!;
    expect(panels.rows.map((r) => [r.key, r.section ?? null])).toEqual([
      ['panelOpacity', null],
      ['hideCursors', 'Collaborate'],
      ['highlightPeerChanges', 'Collaborate'],
    ]);
    // Their old sub-category ids still land on Panels, the retired Layers panel's too
    // (docs/specs/006-document/layers.md "Retired: the Layers panel").
    expect(panels.aliases).toEqual(['layers', 'quickStyle', 'map', 'collaborate']);
  });

  // A row nested under a switch (`parent`) is offered only while that switch is on: each tour's under Learn Tours.
  it("offers a switch's nested rows only while it is on", () => {
    const rows = (preferences: UserPreferences) =>
      visibleCategories({ emailEnabled: false, signedIn: false, preferences })
        .find((c) => c.id === 'tours')!
        .rows.map((r) => r.key);
    expect(rows({ knowledgeToursSeen: true })).toEqual(['knowledgeToursSeen', 'suggestNextApp']);
    expect(rows({})).toContain('knowledgeTour-trust');
  });
});

// Show Connect MCP went with the footer's Connect tab (docs/specs/030-knowledgebase/mcp-connect.md "No tab").
it('has no Show Connect MCP row', () => {
  const keys = SETTINGS_CATEGORIES.flatMap((category) => category.rows.map((r) => r.key));
  expect(keys).not.toContain('showConnectMcp');
});
