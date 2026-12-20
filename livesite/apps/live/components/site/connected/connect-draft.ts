// What Connect Content is about to write (docs/specs/050-connected-content/connected-content.md "Connect Content"):
// the picked item and how it shows, as the link it becomes. Pure.
import type {
  ArticlesShow,
  ConnectedSectionKind,
  DesignShow,
  SectionSource,
} from '@livesite/design/site';
import type { DesignPageChoice, FormChoice, ListedSource } from '@liveworkspace/connected-content';

export type ConnectDraft = {
  picked: ListedSource | null;
  // Articles.
  show: ArticlesShow;
  count: number;
  postsOn: boolean;
  postsUnder: string;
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

export const ARTICLE_SHOWS: { id: ArticlesShow; label: string }[] = [
  { id: 'latest', label: 'Latest 3' },
  { id: 'grid', label: 'Grid' },
  { id: 'list', label: 'List' },
  { id: 'featured', label: 'Featured and List' },
];
export const ARTICLE_COUNTS: { id: number; label: string }[] = [
  { id: 3, label: '3' },
  { id: 6, label: '6' },
  { id: 9, label: '9' },
  { id: 12, label: '12' },
  { id: 0, label: 'All' },
];
export const DESIGN_SHOW_CHOICES: { id: DesignShow; label: string }[] = [
  { id: 'gallery', label: 'Gallery' },
  { id: 'showcase', label: 'Showcase' },
];

/** A fresh draft, from the section's own link when it has one (Change Source). */
export function draftFrom(source: SectionSource | undefined, postsUnder: string): ConnectDraft {
  const draft: ConnectDraft = {
    picked: null,
    show: 'latest',
    count: 3,
    postsOn: true,
    postsUnder,
    formChoices: [],
    form: null,
    submit: '',
    designTab: null,
    designPages: [],
    pages: [],
    designShow: 'gallery',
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
  if (source.kind === 'form') {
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
      return { kind, app: 'liveknowledge', itemId: p.itemId, name: p.name };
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
