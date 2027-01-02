import { describe, expect, it } from 'vitest';

// An editor's Settings catalogue (docs/specs/007-editor/user-preferences.md), whatever rows it holds: each row reads what
// it writes, sends tokens the dashboard takes, and is offered where it applies.

type Prefs = object;
type SuiteRow = {
  kind: string;
  key: string;
  label: string;
  helpArticle?: string;
  section?: string;
  desktopOnly?: string;
  options?: readonly { id: string }[];
  min?: number;
  max?: number;
  read?: (prefs: never) => unknown;
  write?: (prefs: never, next: never) => Prefs;
  event?: { on?: string; off?: string; changed?: string };
};
type SuiteCategory = { id: string; label: string; parent?: string; rows: readonly SuiteRow[] };

export type SettingsCatalogueBindings<C extends SuiteCategory> = {
  SETTINGS_CATEGORIES: readonly C[];
  visibleCategories: (ctx: {
    emailEnabled: boolean;
    signedIn: boolean;
    workbench?: boolean;
    cursorsDrawn?: boolean;
  }) => readonly C[];
  settingsCategoryPath: (category: C) => string;
  HELP_ARTICLES: object;
  TELEMETRY_TYPE_PATTERN: RegExp;
  /** A category a workbench's Settings keep, or null where the editor opens in no workbench (livehuddle). */
  workbenchKeeps: string | null;
  /** An email switch this editor has, offered only where mail can be sent. */
  emailRows: readonly string[];
  /** The Mouse section's rows, or null where the editor has no such section. */
  mouseRows: readonly string[] | null;
};

/** A row with the halves a preference-backed one has, as the cases call them. */
const halves = (row: SuiteRow) => ({
  read: row.read as unknown as (prefs: Prefs) => unknown,
  write: row.write as unknown as (prefs: Prefs, next: unknown) => Prefs,
});

export function describeSettingsCatalogue<C extends SuiteCategory>({
  SETTINGS_CATEGORIES,
  visibleCategories,
  settingsCategoryPath,
  HELP_ARTICLES,
  TELEMETRY_TYPE_PATTERN,
  workbenchKeeps,
  emailRows,
  mouseRows,
}: SettingsCatalogueBindings<C>): void {
  const ALL_ROWS = SETTINGS_CATEGORIES.flatMap((c) => c.rows);
  const TOGGLES = ALL_ROWS.filter((r) => r.kind === 'toggle');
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
  const tokensOf = (row: SuiteRow): string[] =>
    [row.event?.on, row.event?.off, row.event?.changed].filter((t) => t !== undefined);

  describe('settings catalogue', () => {
    it('round-trips every toggle through read/write in both directions', () => {
      // The catalogue is the only place that knows how a setting maps onto
      // UserPreferences, so a row whose write does not land where its read
      // looks would silently be a switch that never moves.
      for (const row of TOGGLES) {
        for (const target of [true, false]) {
          const next = halves(row).write({}, target);
          expect(halves(row).read(next), `${row.key} -> ${target}`).toBe(target);
        }
      }
    });

    it('round-trips every choice and slider too', () => {
      for (const row of CHOICES) {
        for (const option of row.options!) {
          expect(halves(row).read(halves(row).write({}, option.id)), row.key).toBe(option.id);
        }
      }
      for (const row of SLIDERS) {
        for (const value of [row.min, row.max]) {
          expect(halves(row).read(halves(row).write({}, value)), row.key).toBe(value);
        }
      }
    });

    it('offers Button Labels in Appearance, on by default and desktop only', () => {
      const appearance = SETTINGS_CATEGORIES.find((c) => c.id === 'appearance')!;
      const row = appearance.rows.find((r) => r.key === 'dockButtonNames');
      if (row?.kind !== 'toggle') throw new Error('no Button Labels toggle');
      expect(row.label).toBe('Button Labels');
      expect(halves(row).read({})).toBe(true);
      expect(halves(row).read({ dockButtonNames: false })).toBe(false);
      expect(halves(row).write({}, false)).toEqual({ dockButtonNames: false });
      expect(row.desktopOnly).toMatch(/Phones always show these buttons as icons/);
      expect(row.event).toMatchObject({ on: 'DockButtonNamesOn', off: 'DockButtonNamesOff' });
    });

    it('defaults every slider and choice to a value it actually offers', () => {
      for (const row of CHOICES) {
        const fallback = halves(row).read({});
        expect(
          row.options!.map((o) => o.id),
          row.key,
        ).toContain(fallback);
      }
      for (const row of SLIDERS) {
        const fallback = halves(row).read({});
        expect(fallback, row.key).toBeGreaterThanOrEqual(row.min!);
        expect(fallback, row.key).toBeLessThanOrEqual(row.max!);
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

    it('has no Webhooks category, for a guest or an account: connections are inside each item’s Automations', () => {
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
      if (workbenchKeeps === null) return;
      const workbench = visibleCategories({
        emailEnabled: false,
        signedIn: false,
        workbench: true,
      });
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
      for (const key of emailRows) expect(guestRows.map((r) => r.key)).not.toContain(key);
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
      for (const key of emailRows) {
        expect(notifyRows(withEmail)).toContain(key);
        expect(notifyRows(without)).not.toContain(key);
      }
      // The category survives either way: in-editor notifications are not
      // gated on email, so Notifications never becomes a dead end.
      expect(notifyRows(without)).toContain('notificationsEnabled');
    });

    it('never offers a category with no rows', () => {
      // An empty category is a dead end: a row that pushes a blank pane.
      for (const ctx of BOTH_CONTEXTS) {
        for (const category of visibleCategories(ctx)) {
          expect(category.rows.length, category.id).toBeGreaterThan(0);
        }
      }
    });

    if (mouseRows) {
      // A phone has no hover and no middle button: the Mouse section's rows are inert there, as the Map's are.
      it('makes the Mouse section desktop only', () => {
        const rows = SETTINGS_CATEGORIES.flatMap((c) => c.rows).filter(
          (r) => 'section' in r && r.section === 'Mouse',
        );
        expect(rows.map((r) => r.key)).toEqual(mouseRows);
        for (const row of rows) expect(row.desktopOnly).toMatch(/A mouse setting/);
      });
    }

    if (workbenchKeeps !== null) {
      // The editor in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md, Surface table).
      it('leaves the account and tokens, and the Appearance choice, out of a workbench', () => {
        const ctx = { emailEnabled: true, signedIn: true, workbench: true };
        const categories = visibleCategories(ctx);
        const ids = categories.map((c) => c.id);

        for (const hidden of ['account', 'notifications', 'tokens']) {
          expect(ids).not.toContain(hidden);
        }
        expect(ids).toContain(workbenchKeeps);
        const appearance = categories.find((c) => c.id === 'appearance')!;
        expect(appearance.rows.some((r) => r.kind === 'appearance')).toBe(false);
        expect(appearance.rows.length).toBeGreaterThan(0);
        const app = visibleCategories({ ...ctx, workbench: false }).map((c) => c.id);
        expect(app).toEqual(expect.arrayContaining(['account', 'tokens']));
      });
    }
  });

  describe('settings sub-categories', () => {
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
      expect(halves(row).read({})).toBe(false);
      expect(halves(row).read({ autoOpenExplorer: true })).toBe(true);
      expect(halves(row).write({ homeBanner: false }, true)).toEqual({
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
}
