// The Explorer's sections most visits never open load from their own chunks (liveworkspace/docs/specs/004-index/
// one-explorer.md "Cost and performance"): Inbox, Invites, Gallery and Shape Libraries were static imports of
// Explorer.tsx, in every /explorer page's first load. A static import of any of them again, or of an item's History
// from a module the Explorer loads up front, passes every other test; this one fails.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ItemsPane,
  preloadExplorerPanesWhenIdle,
  preloadExplorerView,
  SpacePage,
} from './lazy-panes';

const read = (path: string) => readFileSync(join(__dirname, path), 'utf8');
const staticImports = (src: string) =>
  [...src.matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from\s+'([^']+)'/gms)].map((m) => m[1]!);

describe('the Explorer’s sections', () => {
  it('are not static imports of the Explorer', () => {
    const imports = staticImports(read('Explorer.tsx'));
    for (const module of ['./InboxPane', './InvitesPane', '../library/LibraryViews'])
      expect(imports, module).not.toContain(module);
  });

  it('each load from their own chunk', () => {
    const src = read('lazy-panes.ts');
    for (const module of ['./InboxPane', './InvitesPane', '../library/LibraryViews'])
      expect(src).toContain(`import('${module}')`);
  });

  // The phone's sidebar drawer draws only on a tap of the sections bar, so it is its own chunk.
  it('the phone drawer is not a static import of the Explorer or the bar', () => {
    for (const file of ['Explorer.tsx', 'PhoneSections.tsx'])
      expect(staticImports(read(file)), file).not.toContain('./SectionsDrawer');
    expect(read('lazy-panes.ts')).toContain("import('./SectionsDrawer')");
  });

  // A space's Dashboard (Work Tracker 1673) is every space's first view, yet its widgets load from their own chunk,
  // a skeleton of its shape standing in.
  it('the space Dashboard is not a static import of the Explorer or the team page', () => {
    for (const file of [
      'Explorer.tsx',
      'TeamPane.tsx',
      'ItemsPane.tsx',
      'space-tabs/SpacePage.tsx',
    ])
      expect(staticImports(read(file)), file).not.toContain('./space-dash/SpaceDashboard');
    expect(read('lazy-panes.ts')).toContain("import('./space-dash/SpaceDashboard')");
    expect(read('lazy-panes.ts')).toContain('SpaceDashboard,');
  });

  // A space's head and tab bar, with its Trash target, load from their own chunk (liveworkspace/docs/specs/010-site/
  // blueprints/site.md "Performance and limits"): /explorer sat at its budget, and every space's page draws them.
  it('the space head and tab bar are not static imports of a first-load module', () => {
    for (const file of [
      'space-tabs/SpaceShell.tsx',
      'space-tabs/SpacePage.tsx',
      'TeamPane.tsx',
      'ItemsPane.tsx',
      'Sidebar.tsx',
    ]) {
      const imports = staticImports(read(file));
      for (const module of [
        './SpaceTabs',
        './SpaceHead',
        './hooks',
        './space-tabs/SpaceTabs',
        './space-tabs/hooks',
      ])
        expect(imports, `${file} ${module}`).not.toContain(module);
    }
    expect(read('space-tabs/lazy.ts')).toContain("import('./SpaceHead')");
    expect(read('lazy-panes.ts')).toContain('SpaceHead,');
  });

  // History loads when it is first opened (livediagram/docs/specs/013-workspace/history.md "Speed").
  it('History is not a static import of the dialogs', () => {
    const src = read('OpenDialog.tsx');
    expect(staticImports(src)).not.toContain('../library/HistoryDialog');
    expect(src).toContain("import('../library/HistoryDialog')");
  });

  // The team page loads with the team view (liveworkspace/docs/specs/010-site/blueprints/site.md "Performance and
  // limits"): no module the Explorer loads up front imports it statically.
  it('the team page is not a static import of the team view or the Home tiles', () => {
    for (const file of ['TeamPane.tsx', 'InvitesPane.tsx']) {
      expect(staticImports(read(file)), file).not.toContain('../teams/page/TeamView');
    }
    expect(read('TeamPane.tsx')).toContain("import('../teams/page/TeamView')");
  });
});

// Offline's view, the Details layout and the lens's chips left the first load (liveworkspace/docs/specs/010-site/
// blueprints/site.md "Performance and limits"): /explorer had reached its budget on main.
describe('Offline, Details and the lens’s chips', () => {
  const src = join(__dirname, '..');
  const sources = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === 'test' ? [] : sources(path);
      return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
    });
  // Every static import in the package's code, as the path it resolves to from src/.
  const importsOf = (target: string) =>
    sources(src).filter((file) =>
      staticImports(readFileSync(file, 'utf8')).some(
        (spec) => spec.startsWith('.') && relative(src, join(file, '..', spec)) === target,
      ),
    );

  it('no module imports them statically', () => {
    expect(importsOf('explorer/Lens')).toEqual([]);
    expect(importsOf('explorer/DetailsView')).toEqual([]);
    expect(importsOf('explorer/ThisBrowserPane')).toEqual([]);
    // The Trash's view and Archived's band (Work Tracker 1492) pushed /explorer over its budget as static imports.
    // A space's Archive draws with the Trash's parts, from a chunk of its own.
    const archive = join(src, 'explorer/ArchivePane.tsx');
    expect(importsOf('explorer/ArchivePane')).toEqual([]);
    expect(importsOf('explorer/TrashPane')).toEqual([archive]);
    expect(importsOf('explorer/ShelfIntro')).toEqual([archive]);
    // The Trash's box and the People tab's boxes, with their pictures (Work Tracker 2188 to 2194): only the Trash's, the
    // People tab's and the Dashboard's own chunks draw on a picture's ground, and no page's first load.
    expect(importsOf('explorer/TrashBox')).toEqual([join(src, 'explorer/TrashPane.tsx')]);
    expect(importsOf('teams/page/PeopleTab')).toEqual([
      join(src, 'explorer/space-tabs/MyWorkPeople.tsx'),
    ]);
    expect(importsOf('explorer/space-tabs/MyWorkPeople')).toEqual([]);
    expect(importsOf('ui/picture-ground').sort()).toEqual(
      [
        'explorer/TrashBox.tsx',
        'explorer/TrashPane.tsx',
        'explorer/space-dash/ProCard.tsx',
        'teams/TeamPlan.tsx',
        'teams/page/GuestInvite.tsx',
        'teams/page/PeopleTab.tsx',
        'teams/page/TeamDriveCard.tsx',
        'teams/page/TeamSideCards.tsx',
      ]
        .map((file) => join(src, file))
        .sort(),
    );
    // My Work's Usage tab and the usage card (Work Tracker 1633): only the two Usage tabs' own chunks draw the card.
    expect(importsOf('explorer/space-tabs/MyWorkUsage')).toEqual([]);
    expect(importsOf('explorer/space-tabs/UsageCard').sort()).toEqual([
      join(src, 'explorer/space-tabs/MyWorkUsage.tsx'),
      join(src, 'teams/page/TeamUsage.tsx'),
    ]);
  });

  it('each loads from its own chunk', () => {
    expect(read('lazy-lens.tsx')).toContain("import('./Lens')");
    expect(read('lazy-panes.ts')).toContain("import('./DetailsView')");
    expect(read('lazy-panes.ts')).toContain("import('./ThisBrowserPane')");
    expect(read('lazy-panes.ts')).toContain("import('./TrashPane')");
    expect(read('lazy-panes.ts')).toContain("import('./ShelfIntro')");
    expect(read('lazy-panes.ts')).toContain("import('./space-tabs/MyWorkUsage')");
  });

  // Every list and Home's cards left the first load (Work Tracker 1791): /explorer opens on Home, which draws neither
  // up front; Home's widgets, already their own chunks, bring the cards, rows and ⋯ menus with them.
  it('no module imports the list pane, and Home’s dashboard takes only Live Now’s words of its cards', () => {
    expect(importsOf('explorer/ItemsPane')).toEqual([]);
    expect(read('lazy-panes.ts')).toContain("import('./ItemsPane')");
    expect(read('lazy-panes.ts')).toContain('ItemsPane,');
    const dashboard = staticImports(read('home/HomeDashboard.tsx'));
    expect(dashboard).toContain('./live-info');
    expect(dashboard).not.toContain('./HomeItem');
    for (const file of ['home/live-info.ts', 'HomePane.tsx', 'HomeHero.tsx', 'Sidebar.tsx']) {
      const imports = staticImports(read(file));
      for (const module of ['./HomeItem', './home/HomeItem', './rows', './ItemsPane'])
        expect(imports, `${file} ${module}`).not.toContain(module);
    }
  });

  // A space's page (liveworkspace/docs/specs/010-site/blueprints/site.md "A space's page and the team error words"): Home
  // draws none, and it brought the team page's states, a team's details and the removal rules with it.
  it('only the lists’ own chunk imports a space’s page, and nothing up front the team page or its details', () => {
    const upFront = ['explorer/Explorer.tsx', 'explorer/lazy-panes.ts', 'explorer/Sidebar.tsx'].map(
      (file) => join(src, file),
    );
    expect(importsOf('explorer/space-tabs/SpacePage')).toEqual([
      join(src, 'explorer/ItemsPane.tsx'),
    ]);
    expect(read('lazy-panes.ts')).toContain("import('./space-tabs/SpacePage')");
    expect(read('lazy-panes.ts')).toContain('  SpacePage,\n');
    for (const target of ['explorer/TeamPane', 'teams/team-details', 'teams/rules'])
      for (const file of upFront) expect(importsOf(target), target).not.toContain(file);
  });

  it('the account client passes the team error words on, and uses none', () => {
    const teams = read('../data/teams.ts');
    expect(teams).not.toMatch(/^import\s[^;]*from '\.\/team-errors'/m);
    expect(staticImports(read('../data/team-unconfirmed.ts'))).toEqual([]);
  });

  it('the guard sees a static import', () => {
    // It would pass on an empty tree: ItemsPane's own static import of the lazy lens is found.
    expect(importsOf('explorer/lazy-lens')).toContain(join(src, 'explorer/ItemsPane.tsx'));
  });
});

describe('preloadExplorerView', () => {
  afterEach(() => vi.restoreAllMocks());

  it('fetches a list’s and a space’s page’s code for any view but Home, and nothing for Home', () => {
    const preload = vi.spyOn(ItemsPane, 'preload').mockResolvedValue();
    const page = vi.spyOn(SpacePage, 'preload').mockResolvedValue();
    preloadExplorerView({ kind: 'home' });
    expect(preload).not.toHaveBeenCalled();
    expect(page).not.toHaveBeenCalled();
    preloadExplorerView({ kind: 'recent' });
    preloadExplorerView({ kind: 'trash' });
    expect(preload).toHaveBeenCalledTimes(2);
    expect(page).toHaveBeenCalledTimes(2);
  });
});

describe('preloadExplorerPanesWhenIdle', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('waits for an idle moment, and an unmount before it cancels', () => {
    const request = vi.fn(() => 7);
    const cancel = vi.fn();
    vi.stubGlobal('requestIdleCallback', request);
    vi.stubGlobal('cancelIdleCallback', cancel);
    const stop = preloadExplorerPanesWhenIdle();
    expect(request).toHaveBeenCalledOnce();
    stop();
    expect(cancel).toHaveBeenCalledWith(7);
  });

  it('falls back to a timer where the browser has no idle callback', () => {
    vi.useFakeTimers();
    vi.stubGlobal('requestIdleCallback', undefined);
    const stop = preloadExplorerPanesWhenIdle();
    expect(vi.getTimerCount()).toBe(1);
    stop();
    expect(vi.getTimerCount()).toBe(0);
  });
});
