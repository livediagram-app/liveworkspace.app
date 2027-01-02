// What every page of the site loads up front (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and
// limits"). Next ships app/error.tsx and app/global-error.tsx in every page's first load, and Turbopack gives each its
// own copy of what they import: a static import of the error card from both once put about 20 KiB gzipped on every
// page, `/` and the Explorer included. The card stays behind components/LazyPageError.tsx, and the build's own
// budget (scripts/first-load-budget.ts) catches anything else that grows a first load.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const root = join(__dirname, '..');
const read = (path: string) => readFileSync(join(root, path), 'utf8');
const staticImports = (src: string) =>
  [...src.matchAll(/^import\s+(?!type\b)[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]!);

describe('each app’s drawing behind Home’s hero', () => {
  it('loads from its own chunk: /explorer opens in no app, on the dots', () => {
    const hero = read('../../../packages/explorer/src/hero/HeroBackdrop.tsx');
    expect(staticImports(hero)).not.toContain('./AppBackdrop');
    expect(hero).toContain("import('./AppBackdrop')");
  });
});

describe('every page’s first load', () => {
  it.each(['app/error.tsx', 'app/global-error.tsx'])(
    '%s loads the error card only when it shows',
    (file) => {
      const imports = staticImports(read(file));
      expect(imports).toContain('@/components/LazyPageError');
      expect(imports).not.toContain('@/components/PageError');
      // Nothing heavy of the shared UI either: its barrel brings the optically centred glyphs and their path maths.
      expect(
        imports.filter((p) => p === '@liveworkspace/ui' || p.startsWith('@liveworkspace/icons')),
      ).toEqual([]);
    },
  );

  it('the root error boundary keeps the page light or dark without the Appearance store', () => {
    // A copy of the store (and the app list it resolves the address with) cost every page about 3 KiB (Work Tracker 772).
    expect(staticImports(read('app/global-error.tsx')).sort()).toEqual(
      ['@/components/LazyPageError', 'react'].sort(),
    );
  });

  it('the light pieces those files share import nothing heavy', () => {
    const lazy = read('components/LazyPageError.tsx');
    expect(staticImports(lazy)).toEqual(['@liveworkspace/ui/lazy-panel', './page-error-title']);
    expect(lazy).toContain("import('./PageError')");
    expect(staticImports(read('components/page-error-title.ts'))).toEqual(['react']);
  });

  it('the not-found card is drawn on the server, so it adds no script to any page', () => {
    // Next carries app/not-found.tsx's tree in every page: it and its card stay server components (Work Tracker 446).
    for (const file of ['app/not-found.tsx', 'components/ErrorCard.tsx']) {
      expect(read(file)).not.toMatch(/^['"]use client['"]/m);
      expect(staticImports(read(file))).not.toContain('@/components/PageError');
    }
  });

  it('the not-found card draws the static logo, so the brand palettes load once', () => {
    // The live wordmark is a client component: its chunk (the apps' palettes and colour helpers) loaded on every page a
    // second time beside the page's own copy, about 8.4 KiB on the Explorer (Work Tracker 1671).
    const imports = staticImports(read('components/ErrorCard.tsx'));
    expect(imports).toContain('@liveworkspace/brand/static');
    expect(imports).not.toContain('./Wordmark');
    expect(imports).not.toContain('@liveworkspace/brand');
    expect(read('../../../packages/brand/src/StaticMark.tsx')).not.toMatch(/^['"]use client['"]/m);
  });

  it('the build checks each watched page against its budget', () => {
    const { scripts } = JSON.parse(read('package.json')) as { scripts: { build: string } };
    const build = scripts.build;
    expect(build).toMatch(
      /next build && node scripts\/asset-prefix\.mjs && node scripts\/first-load-budget\.ts/,
    );
  });
});

describe('the header on every page’s first load', () => {
  it('the Product and Support menus load their rows only when one is approached', () => {
    // The rows, their icons and the open menu took `/` past its budget (2026-11-23): only the two buttons are static.
    const menus = read('components/HeaderMenus.tsx');
    expect(staticImports(menus)).not.toContain('./HeaderMenuSurface');
    expect(menus).toContain("import('./HeaderMenuSurface')");
    expect(staticImports(read('components/header-menu-pages.ts'))).toEqual([
      '@liveworkspace/subscription-ui/flag',
    ]);
  });

  it('the account control loads the subscription provider only for someone signed in', () => {
    const control = read('components/AccountControl.tsx');
    expect(staticImports(control).filter((p) => /subscription/i.test(p))).toEqual([
      '@liveworkspace/subscription-ui/flag',
    ]);
    expect(control).toContain("import('@/components/subscription/SiteSubscription')");
  });
});

describe('what a visitor never needs', () => {
  it('signing out loads its steps only when someone signs out', () => {
    // Telling the browser extension there put blog/sprint-retrospective.html past its budget (Work Tracker 2215).
    const imports = staticImports(read('lib/session.ts'));
    expect(imports.filter((p) => /sign-out/.test(p))).toEqual([]);
    expect(read('lib/session.ts')).toContain("import('./sign-out-steps')");
  });

  it('the cookie choice fetches the settings store only for someone signed in', () => {
    // The store brought the account API, the catalogues' loaders and every error's words, about 2.9 KiB on `/`.
    const src = read('components/SiteConsentNotice.tsx');
    expect(staticImports(src)).not.toContain('@/lib/app-settings');
    expect(src).toContain("import('@/lib/app-settings')");
  });

  it('a glyph’s ink is measured without the path library, on every page that draws one', () => {
    // svg-path-bbox and the svgpath under it were about 3.7 KiB of every such page's first load.
    const icons = '../../../packages/icons';
    expect(read(`${icons}/src/ink.ts`)).not.toContain('svg-path-bbox');
    const { dependencies } = JSON.parse(read(`${icons}/package.json`)) as { dependencies?: object };
    expect(dependencies ?? {}).not.toHaveProperty('svg-path-bbox');
  });
});

describe('each app’s rows on every page’s first load', () => {
  // livemanage, the eighth app, added a row to every table of the apps. Two of them were on every page with a header
  // and read by none: a blog article went from 217.8 KiB in 14 scripts to 219.0 in 15 (Work Tracker 2221). The build
  // also looks for them in what it made (lib/first-load/budget.ts KEPT_OUT).
  const packages = (path: string) => read(join('../../../packages', path));
  const exportsOf = (src: string) => [
    ...src.matchAll(/^export\s+\{([^}]*)\}\s+from\s+'([^']+)'/gms),
  ];

  it('the sites list names and links the apps without the table of their items', () => {
    const index = packages('sites/src/index.ts');
    // Handed on, never read: a bundler leaves out a re-export nobody asks for.
    expect(staticImports(index)).toEqual([]);
    expect(exportsOf(index).find(([, , from]) => from === './app-items')?.[1]).toContain(
      'APP_ITEMS',
    );
    expect(staticImports(packages('sites/src/app-origins.ts'))).toEqual(['./index']);
    expect(packages('sites/src/app-origins.ts')).not.toContain('APP_ITEMS');
    expect(JSON.parse(packages('sites/package.json'))).toMatchObject({ sideEffects: false });
  });

  it.each([
    'lib/explorer/page-app.ts',
    'lib/explorer/arrival.ts',
    'lib/explorer/keep-from.ts',
    'lib/explorer/ask-app-guest.ts',
  ])(
    '%s, on pages outside the Explorer, reads neither that table nor the Explorer’s host',
    (file) => {
      const src = read(file);
      expect(src).not.toMatch(/^\s+APP_ITEMS,|import \{[^}]*\bAPP_ITEMS\b/m);
      expect(staticImports(src)).not.toContain('./host');
    },
  );

  it.each(['components/explorer/explorer-link.tsx', 'components/kits/KitRunCard.tsx'])(
    '%s takes the one thing it needs, not the Explorer’s host',
    (file) => expect(staticImports(read(file))).not.toContain('@/lib/explorer/host'),
  );

  it('the cookie choice comes without every app’s settings keys, which the layout’s script alone reads', () => {
    expect(staticImports(read('lib/consent.ts'))).toEqual(['@liveworkspace/attribution/consent']);
    expect(staticImports(read('components/SiteConsentNotice.tsx'))).not.toContain(
      '@/lib/consent-keys',
    );
  });
});

describe('Pro in the Explorer’s first load', () => {
  it('the upload ceiling reads a picture’s own ceiling alone, not the whole limits table', () => {
    // The gallery's upload check is on the Explorer's first load: importing TIER_LIMITS there put the table (about
    // 0.5 KiB gzipped) on it for one number (packages/subscription/src/image-sizes.ts).
    const src = readFileSync(
      join(root, '../../../packages/subscription-ui/src/images/image-limits.ts'),
      'utf8',
    );
    expect(src).toContain('IMAGE_MAX_BYTES_ANY_TIER');
    expect(src).not.toMatch(/\bTIER_LIMITS\b|\bTIERS\b/);
  });
});

describe('the Explorer’s lens on the first load', () => {
  const explorer = (file: string) =>
    readFileSync(join(root, '../../../packages/explorer/src/explorer', file), 'utf8');

  it('the chips load from their own chunk; the lists draw them through lazy-lens', () => {
    // /explorer failed its own budget by 9 bytes on main (2026-11-25): the chips, Offline's view and the Details layout
    // left the first load (packages/explorer/src/explorer/panes-lazy-load.test.ts scans every module).
    expect(explorer('lazy-lens.tsx')).toContain("import('./Lens')");
    expect(staticImports(explorer('lazy-lens.tsx'))).not.toContain('./Lens');
    for (const file of ['ItemsPane.tsx', 'ThisBrowserPane.tsx']) {
      const imports = staticImports(explorer(file));
      expect(imports, file).toContain('./lazy-lens');
      expect(imports, file).not.toContain('./Lens');
    }
  });
});

describe('the Explorer’s lists on the first load', () => {
  const explorer = (file: string) =>
    readFileSync(join(root, '../../../packages/explorer/src/explorer', file), 'utf8');

  it('the list pane and Home’s cards load from their own chunks, a list’s fetched as the page starts', () => {
    // /explorer sat at its 390 KiB budget on main (2026-12-13, Work Tracker 1791): Home, where it opens, draws no list,
    // and Home's cards (with the rows and ⋯ menus they draw with) load with Home's widgets.
    expect(staticImports(explorer('Explorer.tsx'))).not.toContain('./ItemsPane');
    expect(explorer('lazy-panes.ts')).toContain("import('./ItemsPane')");
    expect(staticImports(explorer('home/HomeDashboard.tsx'))).not.toContain('./HomeItem');
    expect(staticImports(explorer('home/live-info.ts'))).toEqual([
      '@liveworkspace/ui/agent-for-person',
    ]);
    expect(read('components/explorer/ExplorerShell.tsx')).toContain(
      'useEffect(() => preloadExplorerView(view), [view])',
    );
  });
});

describe('a space’s page on the Explorer’s first load', () => {
  const explorer = (file: string) => read(join('../../../packages/explorer/src', file));

  it('loads from its own chunk, with the team page and the rules it needs', () => {
    // Everyone's own space took the team page's shape, and /explorer went to 392.2 KiB (Work Tracker 2078). Home draws no
    // space's page (packages/explorer/src/explorer/panes-lazy-load.test.ts scans every module).
    const imports = staticImports(explorer('explorer/Explorer.tsx'));
    expect(imports).not.toContain('./space-tabs/SpacePage');
    expect(imports).not.toContain('./TeamPane');
    const panes = explorer('explorer/lazy-panes.ts');
    expect(staticImports(panes)).not.toContain('./TeamPane');
    expect(panes).toContain("import('./space-tabs/SpacePage')");
  });

  it('the account client takes only New Team’s unconfirmed code, not every team error’s words', () => {
    // The table is about 3.8 KB of sentences, said only by the dialogs and pages that make a change.
    expect(explorer('data/team-calls.ts')).toContain(
      "import { TEAM_CREATE_UNCONFIRMED } from './team-unconfirmed'",
    );
    for (const client of ['data/teams.ts', 'data/team-calls.ts'])
      expect(explorer(client), client).not.toMatch(/^import\s[^;]*from '\.\/team-errors'/m);
  });

  it('the account client sends a change from its own chunk, loaded with the first', () => {
    const client = explorer('data/teams.ts');
    expect(client).toContain("import('./team-calls')");
    expect(staticImports(client)).not.toContain('./team-calls');
  });
});

describe('opening an item ahead in the Explorer’s first load', () => {
  const explorer = (path: string) => read(join('../../../packages/explorer/src/explorer', path));

  it('holds only the listeners; the prefetcher loads with the first intent', () => {
    // The prefetcher and the warm came in whole and took `/explorer` past its budget (2026-11-25, Work Tracker 1437).
    const listeners = explorer('use-intent-prefetch.ts');
    expect(staticImports(listeners)).toEqual(['react']);
    expect(listeners).toContain("import('./intent-prefetch')");
    expect(staticImports(explorer('Explorer.tsx'))).not.toContain('./intent-prefetch');
  });

  it('loads the warm, and the HTML parsing it needs, only with the first warm', () => {
    const prefetch = read('lib/explorer/item-prefetch.ts');
    expect(staticImports(prefetch)).toEqual(['@liveworkspace/sites']);
    expect(prefetch).toContain("import('./item-warm')");
  });
});

describe('the Explorer’s telemetry on the first load', () => {
  it('fetches the closed list of events and the batching engine only when the first event may go out', () => {
    const src = read('lib/explorer/telemetry.ts');
    const imports = staticImports(src);
    expect(imports).not.toContain('@liveworkspace/telemetry/explorer-events');
    expect(imports).not.toContain('@liveworkspace/telemetry/emitter');
    expect(src).toContain("import('@liveworkspace/telemetry/explorer-events')");
    expect(src).toContain("import('@liveworkspace/telemetry/emitter')");
    expect(src).not.toMatch(/^\s*isExplorerTelemetryEvent,$/m);
  });
});
