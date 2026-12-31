// The command palette on a site tab (docs/specs/007-editor/command-palette.md "On a site tab"): the site editor's own
// verbs (its toolbar, its pages, the selected section's toolbar, Publish), each the same action its button runs. The
// fork's canvas tools, element verbs, layout cleanup and canvas options act on elements a site tab has none of, so
// buildEditorCommands leaves them out there and adds these.
import type { Breakpoint } from '@livesites/design/site';
import type { EditorCommand } from './editor-commands';
import type { PublishAccess } from './publish-access';

export type SiteCommandContext = {
  pages: readonly { id: string; title: string; route: string }[];
  /** The page the editor is on (the Pages panel's current row). */
  currentPageId: string | null;
  /** A section of a page is selected (not the header or footer, which neither move nor go). */
  pageSectionSelected: boolean;
  /** The theme's Dark Mode for Visitors follows the system, so the frames can preview dark. */
  darkPreview: boolean;
  scheme: 'light' | 'dark';
  /** A phone's canvas: Pages is a sheet there, and Style offers Remix the Look. */
  phone: boolean;
  /** The Pages sidebar is a slim rail (a desktop's). */
  pagesCollapsed: boolean;
  breakpoint: Breakpoint;
  /** Who may open the Publish panel, and who may publish from it: the corner card's button's own rule. */
  publish: Pick<PublishAccess, 'open' | 'publish'>;
};

export type SiteCommandAction =
  | 'pages'
  | 'pages-collapse'
  | 'add-page'
  | 'add-section'
  | 'style'
  | 'remix'
  | 'shuffle'
  | 'publish'
  | 'preview-dark'
  | 'section-up'
  | 'section-down'
  | 'section-duplicate'
  | 'section-delete'
  | { page: string }
  | { breakpoint: Breakpoint };

const WIDTH_NAMES: Record<Breakpoint, string> = {
  desktop: 'Desktop',
  tablet: 'Tablet',
  phone: 'Phone',
};

/** Every role's: they move the view and change nothing on the site. */
export function siteViewCommands(
  ctx: SiteCommandContext,
  run: (action: SiteCommandAction) => void,
): EditorCommand[] {
  const out: EditorCommand[] = [
    ctx.phone
      ? {
          id: 'site:pages',
          name: 'Open Pages',
          keywords: 'pages sidebar site map routes addresses navigation menu site list tree',
          run: () => run('pages'),
        }
      : {
          id: 'site:pages',
          name: ctx.pagesCollapsed ? 'Expand Pages' : 'Collapse Pages',
          keywords: 'pages sidebar site map rail collapse expand hide show tree',
          run: () => run('pages-collapse'),
        },
  ];
  for (const page of ctx.pages) {
    if (page.id === ctx.currentPageId) continue;
    out.push({
      id: `site:page:${page.id}`,
      name: `Go to ${page.title.trim() || page.route}`,
      keywords: `page go jump open show route ${page.route}`,
      run: () => run({ page: page.id }),
    });
  }
  // One breakpoint shows at a time (site-editor.md "The canvas"): keys 1, 2 and 3, and these.
  for (const bp of ['desktop', 'tablet', 'phone'] as const) {
    if (bp === ctx.breakpoint) continue;
    out.push({
      id: `site:width:${bp}`,
      name: `Show ${WIDTH_NAMES[bp]}`,
      keywords: `breakpoint width size frame device responsive switch ${bp}`,
      run: () => run({ breakpoint: bp }),
    });
  }
  if (ctx.darkPreview) {
    out.push({
      id: 'site:preview-dark',
      name: ctx.scheme === 'dark' ? 'Preview Light' : 'Preview Dark',
      keywords: 'dark mode preview light scheme night visitors appearance',
      run: () => run('preview-dark'),
    });
  }
  // The same panel to someone who only reads it (publishing.md "What a Participant reads"), named as its button is.
  if (ctx.publish.open && !ctx.publish.publish) {
    out.push({
      id: 'site:status',
      name: 'Site Status…',
      keywords: 'status live published address domain history speed web online',
      run: () => run('publish'),
    });
  }
  return out;
}

/** An Editor's: they change the site, or open what changes it. */
export function siteEditCommands(
  ctx: SiteCommandContext,
  run: (action: SiteCommandAction) => void,
): EditorCommand[] {
  const out: EditorCommand[] = [];
  if (ctx.pageSectionSelected) {
    out.push(
      {
        id: 'site:section-up',
        name: 'Move Section Up',
        keywords: 'section move up raise earlier reorder',
        run: () => run('section-up'),
      },
      {
        id: 'site:section-down',
        name: 'Move Section Down',
        keywords: 'section move down lower later reorder',
        run: () => run('section-down'),
      },
      {
        id: 'site:section-duplicate',
        name: 'Duplicate Section',
        keywords: 'section duplicate copy clone repeat',
        run: () => run('section-duplicate'),
      },
      {
        id: 'site:section-delete',
        name: 'Delete Section',
        keywords: 'section delete remove trash',
        run: () => run('section-delete'),
      },
    );
  }
  out.push(
    {
      id: 'site:add-section',
      name: 'Add Section',
      keywords: 'add section library insert block hero features gallery contact new',
      run: () => run('add-section'),
    },
    {
      id: 'site:add-page',
      name: 'Add Page',
      keywords: 'add page new route address site map child',
      run: () => run('add-page'),
    },
    {
      id: 'site:style',
      name: 'Style',
      keywords:
        'style theme studio look presets fine tune type fonts colour color palette corners motion',
      run: () => run('style'),
    },
  );
  if (ctx.phone) {
    out.push({
      id: 'site:remix',
      name: 'Remix the Look',
      keywords: 'remix look style theme carousel try new presets',
      run: () => run('remix'),
    });
  }
  if (!ctx.phone) {
    out.push({
      id: 'site:shuffle',
      name: 'Shuffle the Look',
      keywords: 'shuffle random look theme fresh try new style',
      run: () => run('shuffle'),
    });
  }
  if (ctx.publish.open && ctx.publish.publish) {
    out.push({
      id: 'site:publish',
      name: 'Publish…',
      keywords: 'publish site live address domain go online web launch',
      run: () => run('publish'),
    });
  }
  return out;
}
