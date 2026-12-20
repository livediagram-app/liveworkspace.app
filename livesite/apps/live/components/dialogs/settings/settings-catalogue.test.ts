import { describe, expect, it } from 'vitest';
import { HELP_ARTICLES } from '@/lib/help-articles';
import { SETTINGS_CATEGORIES, settingsCategoryPath, visibleCategories } from './settings-catalogue';
import { TELEMETRY_TYPE_PATTERN } from '@livesite/api-schema';
import type { SettingsRowSpec } from './settings-catalogue';
import type { UserPreferences } from '@/lib/user-preferences';

const ALL_ROWS = SETTINGS_CATEGORIES.flatMap((c) => c.rows);
const TOGGLES = ALL_ROWS.filter((r) => r.kind === 'toggle');
// The switches inside toggle groups, if any: each its own preference, checked like a toggle row's.
const GROUP_TOGGLES = ALL_ROWS.flatMap((r) => (r.kind === 'toggleGroup' ? r.toggles : []));
const CHOICES = ALL_ROWS.filter((r) => r.kind === 'choice');
const SLIDERS = ALL_ROWS.filter((r) => r.kind === 'slider');
const BOTH_CONTEXTS = [
  { emailEnabled: true, signedIn: true },
  { emailEnabled: true, signedIn: false },
  { emailEnabled: false, signedIn: true },
  { emailEnabled: false, signedIn: false },
];

// Every row that reads and writes a preference, whatever its control.
const PREF_BACKED = [...TOGGLES, ...CHOICES, ...SLIDERS];

function tokensOf(row: SettingsRowSpec): string[] {
  if (row.kind === 'toggle') return [row.event.on, row.event.off];
  if (row.kind === 'choice' || row.kind === 'slider') return [row.event.changed];
  return [];
}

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
    const keys = [...ALL_ROWS.map((r) => r.key), ...GROUP_TOGGLES.map((t) => t.key)];
    for (const key of removed) expect(keys, key).not.toContain(key);
  });

  it('round-trips every toggle through read/write in both directions', () => {
    // The catalogue is the only place that knows how a setting maps onto
    // UserPreferences, so a row whose write does not land where its read
    // looks would silently be a switch that never moves.
    for (const row of TOGGLES) {
      for (const target of [true, false]) {
        const next = row.write({}, target);
        expect(row.read(next), `${row.key} -> ${target}`).toBe(target);
      }
    }
  });

  it('round-trips every choice and slider too', () => {
    for (const row of CHOICES) {
      for (const option of row.options) {
        expect(row.read(row.write({}, option.id)), row.key).toBe(option.id);
      }
    }
    for (const row of SLIDERS) {
      for (const value of [row.min, row.max]) {
        expect(row.read(row.write({}, value)), row.key).toBe(value);
      }
    }
  });

  // docs/specs/007-editor/user-preferences.md "Getting Started": livesite has no tours, so it holds Suggest Other Apps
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
    expect(tours.collapsedSections).toBeUndefined();
  });

  // A phone has no middle button: the Mouse section's row is inert there.
  it('makes the Mouse section desktop only', () => {
    const rows = SETTINGS_CATEGORIES.flatMap((c) => c.rows).filter(
      (r) => 'section' in r && r.section === 'Mouse',
    );
    expect(rows.map((r) => r.key)).toEqual(['middleMousePan']);
    for (const row of rows) expect(row.desktopOnly).toMatch(/A mouse setting/);
  });

  it('offers Button Labels in Appearance, on by default and desktop only', () => {
    const appearance = SETTINGS_CATEGORIES.find((c) => c.id === 'appearance')!;
    const row = appearance.rows.find((r) => r.key === 'dockButtonNames');
    if (row?.kind !== 'toggle') throw new Error('no Button Labels toggle');
    expect(row.label).toBe('Button Labels');
    expect(row.read({})).toBe(true);
    expect(row.read({ dockButtonNames: false })).toBe(false);
    expect(row.write({}, false)).toEqual({ dockButtonNames: false });
    expect(row.desktopOnly).toMatch(/Phones always show these buttons as icons/);
    expect(row.event).toMatchObject({ on: 'DockButtonNamesOn', off: 'DockButtonNamesOff' });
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

  it('defaults every slider and choice to a value it actually offers', () => {
    for (const row of CHOICES) {
      const fallback = row.read({});
      expect(
        row.options.map((o) => o.id),
        row.key,
      ).toContain(fallback);
    }
    for (const row of SLIDERS) {
      const fallback = row.read({});
      expect(fallback, row.key).toBeGreaterThanOrEqual(row.min);
      expect(fallback, row.key).toBeLessThanOrEqual(row.max);
    }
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

  it('keeps row keys and telemetry tokens unique', () => {
    const keys = ALL_ROWS.map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
    const tokens = PREF_BACKED.flatMap(tokensOf);
    expect(new Set(tokens).size).toBe(tokens.length);
  });

  it('emits telemetry tokens the public dashboard will accept', () => {
    // docs/specs/017-telemetry/telemetry.md bounds the `type` slot so the dashboard can never render
    // user-generated content. A token that fails the pattern is dropped on
    // the floor, which is invisible until the chart is missing a series.
    for (const token of ALL_ROWS.flatMap(tokensOf)) {
      expect(TELEMETRY_TYPE_PATTERN.test(token), token).toBe(true);
    }
  });

  it('points every help link at a registered article', () => {
    for (const row of ALL_ROWS) {
      if (!row.helpArticle) continue;
      expect(HELP_ARTICLES, row.key).toHaveProperty(row.helpArticle);
    }
  });

  it('titles every row in Title Case', () => {
    // House style (the same rule the help centre's labels follow): every
    // word capitalised except the short joining words, which never lead.
    const MINOR = new Set(['a', 'an', 'and', 'the', 'on', 'of', 'in', 'to', 'or', 'my', 'me']);
    for (const row of ALL_ROWS) {
      const words = row.label.replace(/^Email:\s*/, '').split(' ');
      words.forEach((word, i) => {
        const bare = word.replace(/[^A-Za-z-]/g, '');
        if (!bare) return;
        if (i > 0 && MINOR.has(bare.toLowerCase())) return;
        expect(bare[0], `${row.label} -> "${word}"`).toBe(bare[0]!.toUpperCase());
      });
    }
  });

  // The editor in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md, Surface table).
  it('leaves the account and tokens, and the Appearance choice, out of a workbench', () => {
    const ctx = { emailEnabled: true, signedIn: true, workbench: true };
    const categories = visibleCategories(ctx);
    const ids = categories.map((c) => c.id);

    for (const hidden of ['account', 'notifications', 'tokens']) {
      expect(ids).not.toContain(hidden);
    }
    expect(ids).toContain('editor');
    const appearance = categories.find((c) => c.id === 'appearance')!;
    expect(appearance.rows.some((r) => r.kind === 'appearance')).toBe(false);
    expect(appearance.rows.length).toBeGreaterThan(0);
    const app = visibleCategories({ ...ctx, workbench: false }).map((c) => c.id);
    expect(app).toEqual(expect.arrayContaining(['account', 'tokens']));
  });

  it('nests Notifications and API Tokens under Account, directly after it', () => {
    const ids = SETTINGS_CATEGORIES.map((c) => c.id);
    const at = ids.indexOf('account');
    expect(ids.slice(at, at + 3)).toEqual(['account', 'notifications', 'tokens']);
    for (const id of ['notifications', 'tokens'])
      expect(SETTINGS_CATEGORIES.find((c) => c.id === id)!.parent).toBe('account');
    const topLevel = SETTINGS_CATEGORIES.filter((c) => !c.parent).map((c) => c.id);
    expect(topLevel.slice(-2)).toEqual(['account', 'privacy']);
  });

  it('offers API Tokens to a guest too', () => {
    // Its row says why it is empty and links to sign in.
    const ids = visibleCategories({ emailEnabled: false, signedIn: false }).map((c) => c.id);
    expect(ids).toContain('tokens');
  });

  it('has no Webhooks category, for a guest or an account: connections are inside each design’s Automations', () => {
    for (const signedIn of [false, true]) {
      const ids = visibleCategories({ emailEnabled: false, signedIn }).map((c) => c.id);
      expect(ids).not.toContain('webhooks');
    }
  });

  it('shows a guest Your Data the same way: a stand-in that says to sign in', () => {
    const guest = visibleCategories({ emailEnabled: false, signedIn: false });
    const data = guest.find((c) => c.id === 'data')!;
    expect(data.parent).toBe('account');
    expect(data.rows).toEqual([
      expect.objectContaining({ kind: 'note', key: 'dataExportSignIn', signIn: true }),
    ]);
    const ids = visibleCategories({ emailEnabled: false, signedIn: true }).map((c) => c.id);
    expect(ids).not.toContain('data');
    const workbench = visibleCategories({ emailEnabled: false, signedIn: false, workbench: true });
    expect(workbench.map((c) => c.id)).not.toContain('data');
  });

  it('has no row that opens another category: a setting shows where it belongs', () => {
    expect(ALL_ROWS.map((r) => r.kind)).not.toContain('link');
  });

  it('drops the email rows unless mail can be sent AND someone is signed in', () => {
    const withEmail = visibleCategories({ emailEnabled: true, signedIn: true });
    const without = visibleCategories({ emailEnabled: false, signedIn: true });
    const guest = visibleCategories({ emailEnabled: true, signedIn: false });
    const guestRows = guest.find((c) => c.id === 'notifications')!.rows;
    expect(guestRows.map((r) => r.key)).not.toContain('notifyComments');
    // ...but the section still says the settings exist, the same way the API
    // tokens row does, rather than vanishing without explanation.
    expect(guestRows.map((r) => r.key)).toContain('emailSignIn');
    expect(withEmailRows()).not.toContain('emailSignIn');
    function withEmailRows() {
      return visibleCategories({ emailEnabled: true, signedIn: true })
        .find((c) => c.id === 'notifications')!
        .rows.map((r) => r.key);
    }
    const notifyRows = (cats: typeof withEmail) =>
      cats.find((c) => c.id === 'notifications')!.rows.map((r) => r.key);
    expect(notifyRows(withEmail)).toContain('notifyComments');
    expect(notifyRows(without)).not.toContain('notifyComments');
    // The category survives either way: in-editor notifications are not
    // gated on email, so Notifications never becomes a dead end.
    expect(notifyRows(without)).toContain('notificationsEnabled');
    // A teammate assigning you an action emails you (docs/specs/012-collaboration/assigned-actions.md).
    expect(notifyRows(withEmail)).toContain('notifyActionAssigned');
    expect(notifyRows(without)).not.toContain('notifyActionAssigned');
  });

  it('never offers a category with no rows', () => {
    // An empty category is a dead end: a row that pushes a blank pane.
    for (const ctx of BOTH_CONTEXTS) {
      for (const category of visibleCategories(ctx)) {
        expect(category.rows.length, category.id).toBeGreaterThan(0);
      }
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
    // (docs/specs/006-design/layers.md "Retired: the Layers panel").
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

  it('names a sub-category by its path', () => {
    const notifications = SETTINGS_CATEGORIES.find((c) => c.id === 'notifications')!;
    expect(settingsCategoryPath(notifications)).toBe('Account › Notifications');
    expect(settingsCategoryPath(SETTINGS_CATEGORIES.find((c) => c.id === 'panels')!)).toBe(
      'Panels',
    );
  });
});

// Only where cursors are drawn (docs/specs/012-collaboration/collaborator-enhancements.md): the row, and so the
// dialog's search over it, follows whether the tab on screen draws other people's cursors.
describe('Hide Participant Cursors row', () => {
  const offered = (cursorsDrawn?: boolean) =>
    visibleCategories({ emailEnabled: true, signedIn: true, cursorsDrawn })
      .flatMap((c) => c.rows)
      .some((r) => r.key === 'hideCursors');

  it('is offered where the tab draws cursors, and when nothing says otherwise', () => {
    expect(offered(true)).toBe(true);
    expect(offered(undefined)).toBe(true);
  });

  it('is absent where the tab draws none', () => {
    expect(offered(false)).toBe(false);
  });
});

// Automatically Open Explorer (liveworkspace/docs/specs/004-index/one-explorer.md "Opening on the Explorer").
describe('Automatically Open Explorer row', () => {
  const explorer = SETTINGS_CATEGORIES.find((category) =>
    category.rows.some((row) => row.key === 'homeBanner'),
  )!;
  const row = explorer.rows.find((r) => r.key === 'autoOpenExplorer')!;

  it('sits in Explorer directly above Show Home Banner', () => {
    expect(explorer.label).toBe('Explorer');
    const keys = explorer.rows.map((r) => r.key);
    expect(keys.indexOf('autoOpenExplorer')).toBe(0);
    expect(keys.indexOf('homeBanner')).toBe(1);
    expect(row.label).toBe('Automatically Open Explorer');
  });

  it('is off by default, and writes only its own key', () => {
    if (row.kind !== 'toggle') throw new Error('expected a toggle');
    expect(row.read({})).toBe(false);
    expect(row.read({ autoOpenExplorer: true })).toBe(true);
    expect(row.write({ homeBanner: false }, true)).toEqual({
      homeBanner: false,
      autoOpenExplorer: true,
    });
    expect(row.event).toEqual({
      category: 'UI',
      on: 'AutoOpenExplorerOn',
      off: 'AutoOpenExplorerOff',
    });
  });
});
