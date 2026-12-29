// What Connect Content is about to write (docs/specs/050-connected-content/connected-content.md "Connect Content"):
// the picked item and how it shows, as the link it becomes. Pure.
import type {
  ArticlesShow,
  ConnectedSectionKind,
  DesignShow,
  DocsShow,
  FormShow,
  SectionSource,
} from '@livesites/design/site';
import type { DesignPageChoice, FormChoice, ListedSource } from '@liveworkspace/connected-content';

export type ConnectDraft = {
  picked: ListedSource | null;
  // Articles.
  show: ArticlesShow;
  count: number;
  postsOn: boolean;
  postsUnder: string;
  // Docs: its layout.
  docsShow: DocsShow;
  // Forms: its layout.
  formShow: FormShow;
  // Forms: the plan's published forms, and the one shown.
  formChoices: FormChoice[];
  form: FormChoice | null;
  submit: string;
  // Designs: the design's tab, its pages and which are shown (empty: every one).
  designTab: string | null;
  designPages: DesignPageChoice[];
  pages: string[];
  designShow: DesignShow;
};

// Each kind's Shows (connected-content.md "Layouts"), with the line their hover card says.
export type ShowChoice<T extends string> = { id: T; label: string; words: string };

export const ARTICLE_SHOWS: ShowChoice<ArticlesShow>[] = [
  { id: 'latest', label: 'Latest 3', words: 'The three newest as cards in a row.' },
  { id: 'grid', label: 'Grid', words: 'Cards three across.' },
  { id: 'list', label: 'List', words: 'One article to a row.' },
  {
    id: 'featured',
    label: 'Featured and List',
    words: 'The newest large, the rest as rows beside it.',
  },
  { id: 'index', label: 'Index', words: 'A compact index of dates and titles.' },
  { id: 'carousel', label: 'Carousel', words: 'Cards in a row that scrolls sideways.' },
  { id: 'magazine', label: 'Magazine', words: 'The newest across the width, the rest under it.' },
];
export const DOCS_SHOW_CHOICES: ShowChoice<DocsShow>[] = [
  { id: 'sidebar', label: 'Sidebar', words: 'The page tree on the left, the page beside it.' },
  { id: 'rail', label: 'Right Rail', words: 'The page first, its tree in a rail on the right.' },
  { id: 'focus', label: 'Focus', words: 'One centred column, the pages folded above it.' },
  { id: 'cards', label: 'Cards', words: 'The front page, then each topic as a card.' },
  { id: 'help', label: 'Help Centre', words: 'A search band over groups of help links.' },
  { id: 'contents', label: 'Contents', words: 'The front page, then a numbered contents.' },
];
export const FORM_SHOW_CHOICES: ShowChoice<FormShow>[] = [
  { id: 'stacked', label: 'Stacked', words: 'One question under another.' },
  { id: 'columns', label: 'Two Columns', words: 'Short answers two across, long ones full width.' },
  { id: 'card', label: 'Card', words: 'The form on a raised card.' },
  { id: 'split', label: 'Split', words: 'The form’s words on the left, its questions right.' },
  { id: 'inline', label: 'Inline', words: 'The questions side by side in one row.' },
  { id: 'underlined', label: 'Underlined', words: 'Editorial fields ruled underneath.' },
];
export const ARTICLE_COUNTS: { id: number; label: string }[] = [
  { id: 3, label: '3' },
  { id: 6, label: '6' },
  { id: 9, label: '9' },
  { id: 12, label: '12' },
  { id: 0, label: 'All' },
];
export const DESIGN_SHOW_CHOICES: ShowChoice<DesignShow>[] = [
  { id: 'gallery', label: 'Gallery', words: 'The pages side by side, each with its name.' },
  { id: 'showcase', label: 'Showcase', words: 'The first page large, the rest in a row under it.' },
  { id: 'filmstrip', label: 'Filmstrip', words: 'Large pages in a row that scrolls sideways.' },
  { id: 'browser', label: 'Browser Frames', words: 'Each page in a browser window, two across.' },
  { id: 'stack', label: 'Stack', words: 'Each page full width, one under another.' },
  { id: 'mosaic', label: 'Mosaic', words: 'One page large, the rest filling in around it.' },
];

const isOf = <T extends string>(list: ShowChoice<T>[], v: string | undefined): v is T =>
  list.some((c) => c.id === v);

/** The draft's Show fields as the link has them: the link's Show is the truth once connected, so a Look chosen
 *  elsewhere (Swap Layout, Shuffle) shows here at once. */
export function linkShows(source: SectionSource): Partial<ConnectDraft> {
  switch (source.kind) {
    case 'articles':
      return { show: source.show };
    case 'docs':
      return { docsShow: source.show ?? 'sidebar' };
    case 'form':
      return { formShow: source.show ?? 'stacked' };
    case 'design':
      return { designShow: source.show };
  }
}

/** A fresh draft, from the section's own link when it has one (Change Source), else with the Show its gallery card
 *  presets (`preset`, the variant's: connectedShowOf). */
export function draftFrom(
  source: SectionSource | undefined,
  postsUnder: string,
  preset?: string,
): ConnectDraft {
  const draft: ConnectDraft = {
    picked: null,
    show: isOf(ARTICLE_SHOWS, preset) ? preset : 'latest',
    count: 3,
    postsOn: true,
    postsUnder,
    docsShow: isOf(DOCS_SHOW_CHOICES, preset) ? preset : 'sidebar',
    formShow: isOf(FORM_SHOW_CHOICES, preset) ? preset : 'stacked',
    formChoices: [],
    form: null,
    submit: '',
    designTab: null,
    designPages: [],
    pages: [],
    designShow: isOf(DESIGN_SHOW_CHOICES, preset) ? preset : 'gallery',
  };
  if (!source) return draft;
  draft.picked = {
    kind: source.kind,
    app: source.app,
    itemId: source.itemId,
    name: source.name,
    ...(source.kind === 'articles' && source.folder ? { folder: true as const } : {}),
    detail: '',
    updatedAt: 0,
  };
  if (source.kind === 'articles') {
    draft.show = source.show;
    draft.count = source.count;
    draft.postsOn = !!source.postPageId;
  }
  if (source.kind === 'docs') draft.docsShow = source.show ?? 'sidebar';
  if (source.kind === 'form') {
    draft.formShow = source.show ?? 'stacked';
    draft.form = { tabId: source.tabId, name: source.name, code: source.code, open: true };
    draft.submit = source.submit ?? '';
  }
  if (source.kind === 'design') {
    draft.designTab = source.tabId;
    draft.pages = [...source.pages];
    draft.designShow = source.show;
  }
  return draft;
}

/** The link the draft makes, or null while it lacks a part (a form's tab, a design's tab). */
export function draftSource(kind: ConnectedSectionKind, d: ConnectDraft): SectionSource | null {
  const p = d.picked;
  if (!p || p.kind !== kind) return null;
  switch (kind) {
    case 'articles':
      return {
        kind,
        app: 'livedocuments',
        itemId: p.itemId,
        name: p.name,
        ...(p.folder ? { folder: true as const } : {}),
        // Latest 3 is three: the count is for the other shows.
        show: d.show,
        count: d.show === 'latest' ? 3 : d.count,
      };
    case 'docs':
      return { kind, app: 'liveknowledge', itemId: p.itemId, name: p.name, show: d.docsShow };
    case 'form': {
      if (!d.form) return null;
      const submit = d.submit.trim().slice(0, 40);
      return {
        kind,
        app: 'liveplanner',
        itemId: p.itemId,
        name: d.form.name || p.name,
        tabId: d.form.tabId,
        code: d.form.code,
        ...(submit ? { submit } : {}),
        show: d.formShow,
      };
    }
    case 'design':
      if (!d.designTab) return null;
      return {
        kind,
        app: 'livedesign',
        itemId: p.itemId,
        name: p.name,
        tabId: d.designTab,
        pages: d.pages.slice(0, 12),
        show: d.designShow,
      };
  }
}
