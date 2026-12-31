import { describe, expect, it, vi } from 'vitest';
import { buildEditorCommands, type CommandContext, type CommandHandlers } from './editor-commands';

// A no-op handler set with spies, so a test can assert a command runs the
// handler it claims to.
function handlers(): CommandHandlers {
  return {
    renameSite: vi.fn(),
    deleteSite: vi.fn(),
    openShare: vi.fn(),
    openCollaborators: vi.fn(),
    undo: vi.fn(),
    redo: vi.fn(),
    toggleZen: vi.fn(),
    fitToScreen: vi.fn(),
    openExport: vi.fn(),
    openSettings: vi.fn(),
    openShortcuts: vi.fn(),
    site: vi.fn(),
  };
}

const base: CommandContext = {
  isReadOnly: false,
  canUndo: false,
  canRedo: false,
  zenMode: false,
  canShare: true,
  isOffline: false,
};

const ids = (ctx: CommandContext) => buildEditorCommands(ctx, handlers()).map((c) => c.id);

describe('buildEditorCommands: design commands', () => {
  it('offers no tab verbs and no Import: a site has one tab (site-editor.md "One site, one tab")', () => {
    for (const gone of ['create-tab', 'rename-tab', 'import'])
      expect(ids(base)).not.toContain(gone);
  });

  it("always offers the site's own commands", () => {
    expect(ids(base)).toEqual(expect.arrayContaining(['rename-site', 'delete-design', 'share']));
  });

  it('hides Share for non-owners', () => {
    expect(ids({ ...base, canShare: false })).not.toContain('share');
  });

  it('hides Share for offline sites (docs/specs/006-site/offline-mode.md)', () => {
    expect(ids({ ...base, isOffline: true })).not.toContain('share');
  });
});

// Rename renames in the Explorer panel (liveworkspace/docs/specs/004-index/one-explorer.md "Rename from the
// search"), which Zen mode does not show.
describe('buildEditorCommands: Rename and the Explorer panel', () => {
  it('offers rename-site where the panel opens, and not in Zen mode', () => {
    expect(ids(base)).toContain('rename-site');
    expect(ids({ ...base, zenMode: true })).not.toContain('rename-site');
  });
});

// The editor in a workbench (docs/specs/013-workspace/blueprints/workbench-embeds.md, Surface table).
describe('buildEditorCommands: in a workbench', () => {
  it('offers neither Share, Delete design nor its Rename, and keeps the rest', () => {
    const inWorkbench = ids({ ...base, canShare: true, workbench: true });
    expect(inWorkbench).not.toContain('share');
    expect(inWorkbench).not.toContain('delete-design');
    expect(inWorkbench).not.toContain('rename-site');
    expect(ids({ ...base, canShare: true })).toEqual(
      expect.arrayContaining(['share', 'delete-design']),
    );
  });
});

// docs/specs/007-editor/command-palette.md: the app-level command palette expansion.
describe('buildEditorCommands: app-level commands (docs/specs/007-editor/command-palette.md)', () => {
  it('offers the view and dialog commands for editors', () => {
    expect(ids(base)).toEqual(
      expect.arrayContaining(['zen', 'fit-to-screen', 'export', 'settings', 'shortcuts']),
    );
  });

  it('offers Undo / Redo only when there is history to walk', () => {
    expect(ids(base)).not.toContain('undo');
    expect(ids(base)).not.toContain('redo');
    expect(ids({ ...base, canUndo: true })).toContain('undo');
    expect(ids({ ...base, canRedo: true })).toContain('redo');
  });

  it('read-only sessions get exactly the view-safe subset', () => {
    // Nothing here writes to the site, which is the property this test exists to hold.
    expect(ids({ ...base, isReadOnly: true })).toEqual([
      'zen',
      'fit-to-screen',
      'export',
      // Reads the room, writes nothing: a viewer may ask who else is here.
      'collaborators',
    ]);
  });

  it('offers Collaborators to everyone, shared or not, owner or not', () => {
    // The panel answers "who is in this site": a question that is just as
    // valid alone, on someone else's link, or on an offline site.
    for (const over of [
      {},
      { canShare: false },
      { isOffline: true },
      { isReadOnly: true },
    ] as Partial<CommandContext>[]) {
      expect(ids({ ...base, ...over })).toContain('collaborators');
    }
  });

  it('runs the collaborators handler', () => {
    const h = handlers();
    buildEditorCommands(base, h)
      .find((c) => c.id === 'collaborators')!
      .run();
    expect(h.openCollaborators).toHaveBeenCalledOnce();
  });

  it('names the zen command by its direction', () => {
    const name = (zen: boolean) =>
      buildEditorCommands({ ...base, zenMode: zen }, handlers()).find((c) => c.id === 'zen')!.name;
    expect(name(false)).toBe('Enter zen mode');
    expect(name(true)).toBe('Exit zen mode');
  });

  it('dispatches the app-level handlers', () => {
    const h = handlers();
    const cmds = buildEditorCommands({ ...base, canUndo: true, canRedo: true }, h);
    cmds.find((c) => c.id === 'undo')!.run();
    cmds.find((c) => c.id === 'export')!.run();
    expect(h.undo).toHaveBeenCalledOnce();
    expect(h.openExport).toHaveBeenCalledOnce();
  });
});

// A site tab (docs/specs/007-editor/command-palette.md "On a site tab"): the site editor's commands.
describe('buildEditorCommands: a site tab', () => {
  const site = {
    pages: [
      { id: 'home', title: 'Home', route: '/' },
      { id: 'menu', title: 'Menu', route: '/menu' },
    ],
    currentPageId: 'home',
    pageSectionSelected: false,
    darkPreview: false,
    scheme: 'light' as const,
    phone: false,
    pagesCollapsed: false,
    breakpoint: 'desktop' as const,
    publish: { open: true, publish: true },
  };
  const siteCtx: CommandContext = { ...base, site };

  it("offers the site's own: pages, other pages, the other breakpoints, Add Page, Add Section, Style, Shuffle and Publish", () => {
    expect(ids(siteCtx)).toEqual(
      expect.arrayContaining([
        'site:pages',
        'site:page:menu',
        'site:width:tablet',
        'site:width:phone',
        'site:add-page',
        'site:add-section',
        'site:style',
        'site:shuffle',
        'site:publish',
        'fit-to-screen',
        'export',
      ]),
    );
    expect(ids(siteCtx)).not.toContain('site:page:home');
    expect(ids(siteCtx)).not.toContain('site:width:desktop');
    expect(ids(siteCtx)).not.toContain('site:tablet');
    const names = buildEditorCommands(siteCtx, handlers()).map((c) => c.name);
    expect(names).toEqual(
      expect.arrayContaining(['Show Tablet', 'Show Phone', 'Collapse Pages', 'Style']),
    );
    expect(names).not.toContain('Open Theme Studio');
  });

  it("offers the selected section's moves only for a page's section", () => {
    expect(ids(siteCtx)).not.toContain('site:section-delete');
    const picked = ids({ ...siteCtx, site: { ...site, pageSectionSelected: true } });
    expect(picked).toEqual(
      expect.arrayContaining([
        'site:section-up',
        'site:section-down',
        'site:section-duplicate',
        'site:section-delete',
      ]),
    );
  });

  it('names Preview Dark by what it does, while the theme follows the system', () => {
    expect(ids(siteCtx)).not.toContain('site:preview-dark');
    const dark = buildEditorCommands(
      { ...siteCtx, site: { ...site, darkPreview: true, scheme: 'dark' } },
      handlers(),
    ).find((c) => c.id === 'site:preview-dark');
    expect(dark?.name).toBe('Preview Light');
  });

  it('switches the breakpoint on a phone too, and adds Remix the Look beside Style there', () => {
    const phone = buildEditorCommands(
      { ...siteCtx, site: { ...site, phone: true, breakpoint: 'phone' } },
      handlers(),
    );
    const names = phone.map((c) => c.name);
    expect(names).toEqual(
      expect.arrayContaining([
        'Show Desktop',
        'Show Tablet',
        'Open Pages',
        'Style',
        'Remix the Look',
      ]),
    );
    expect(phone.map((c) => c.id)).not.toContain('site:shuffle');
  });

  it("keeps a visitor to the view's commands, and runs the site's action", () => {
    const h = handlers();
    const view = buildEditorCommands({ ...siteCtx, isReadOnly: true }, h);
    expect(view.map((c) => c.id)).toEqual(expect.arrayContaining(['site:pages', 'site:page:menu']));
    expect(view.map((c) => c.id)).not.toContain('site:add-section');
    expect(view.map((c) => c.id)).not.toContain('site:publish');
    view.find((c) => c.id === 'site:page:menu')!.run();
    expect(h.site).toHaveBeenCalledWith({ page: 'menu' });
  });

  it('offers Publish, the Site Status to read, or neither, as the corner card does', () => {
    const as = (publish: { open: boolean; publish: boolean }, isReadOnly: boolean) =>
      ids({ ...siteCtx, isReadOnly, site: { ...site, publish } });
    const editor = as({ open: true, publish: true }, false);
    expect(editor).toContain('site:publish');
    expect(editor).not.toContain('site:status');
    const participant = as({ open: true, publish: false }, true);
    expect(participant).toContain('site:status');
    expect(participant).not.toContain('site:publish');
    for (const none of [
      as({ open: false, publish: false }, true),
      as({ open: false, publish: false }, false),
    ]) {
      expect(none).not.toContain('site:publish');
      expect(none).not.toContain('site:status');
    }
  });

  it("opens the panel from a Participant's Site Status, whose name never says Publish", () => {
    const h = handlers();
    const status = buildEditorCommands(
      { ...siteCtx, isReadOnly: true, site: { ...site, publish: { open: true, publish: false } } },
      h,
    ).find((c) => c.id === 'site:status')!;
    expect(status.name).toBe('Site Status…');
    status.run();
    expect(h.site).toHaveBeenCalledWith('publish');
  });
});
