// What Connect Content is about to write (docs/specs/050-connected-content/connected-content.md "Connect Content"):
// the picked item and how it shows, as the link it becomes. Pure.
import type {
  ArticlesShow,
  CardSlot,
  CardsShow,
  CardsSort,
  ConnectedSectionKind,
  DeckShow,
  DesignShow,
  DiagramShow,
  DocsShow,
  FormShow,
  InfographicShow,
  SectionSource,
} from '@livesites/design/site';
import {
  GROUPED_SHOWS,
  pinnedSlots,
  showsRows,
  type DesignPageChoice,
  type FormChoice,
  type ListedSource,
  type SlotField,
} from '@liveworkspace/connected-content';
import type { DiagramTabChoice, PlanCardsOutline } from '@/lib/api/connected';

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
  // Diagrams: its layout, the diagram's tabs and which are shown, in the order chosen.
  diagramShow: DiagramShow;
  diagramChoices: DiagramTabChoice[];
  diagramTabs: string[];
  // Cards: its layout, which cards, how they're ordered and how many, and each slot's field.
  cardsShow: CardsShow;
  cardsOutline: PlanCardsOutline | null;
  board: string;
  column: string;
  cardType: string;
  hideDone: boolean;
  sort: CardsSort;
  cardsCount: number;
  // Cards from a sheet, when `sheet` names one: how its rows are grouped, filtered and sorted, each by a column's id.
  sheet: string;
  groupBy: string;
  where: string;
  is: string;
  sortBy: string;
  reverse: boolean;
  slots: Partial<Record<CardSlot, string>>;
  // Slides: its layout and Featured's slide.
  deckShow: DeckShow;
  slide: string;
  // Infographics: its layout.
  infographicShow: InfographicShow;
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
export const SITE_SHOW_CHOICES: ShowChoice<DesignShow>[] = [
  { id: 'gallery', label: 'Gallery', words: 'The pages side by side, each with its name.' },
  { id: 'showcase', label: 'Showcase', words: 'The first page large, the rest in a row under it.' },
  { id: 'filmstrip', label: 'Filmstrip', words: 'Large pages in a row that scrolls sideways.' },
  { id: 'browser', label: 'Browser Frames', words: 'Each page in a browser window, two across.' },
  { id: 'stack', label: 'Stack', words: 'Each page full width, one under another.' },
  { id: 'mosaic', label: 'Mosaic', words: 'One page large, the rest filling in around it.' },
];

export const DIAGRAM_SHOW_CHOICES: ShowChoice<DiagramShow>[] = [
  { id: 'full', label: 'Full Width', words: 'The tab drawn crisp across the width.' },
  { id: 'framed', label: 'Framed', words: 'On a raised card, its name as the caption.' },
  { id: 'split', label: 'Split', words: 'Your words on the left, the diagram on the right.' },
  { id: 'gallery', label: 'Gallery', words: 'Several tabs two across, each with its name.' },
  { id: 'zoom', label: 'Zoomable', words: 'Pan and zoom on the published site.' },
  { id: 'tabs', label: 'Tabs', words: 'The tab names as a switcher.' },
];
export const CARDS_SHOW_CHOICES: ShowChoice<CardsShow>[] = [
  { id: 'grid', label: 'Grid', words: 'Cards three across, with their pictures.' },
  { id: 'list', label: 'List', words: 'One card to a row.' },
  { id: 'menu', label: 'Menu', words: 'Names and prices with dotted leaders, in groups.' },
  { id: 'table', label: 'Table', words: 'A table of the fields, one card to a row.' },
  { id: 'board', label: 'Board', words: 'The columns or groups side by side.' },
  { id: 'checklist', label: 'Reminders', words: 'Round ticks and due dates, done struck through.' },
  { id: 'agenda', label: 'Agenda', words: 'Cards under their dates.' },
];
export const DECK_SHOW_CHOICES: ShowChoice<DeckShow>[] = [
  { id: 'slideshow', label: 'Slideshow', words: 'One slide at a time, with arrows and dots.' },
  { id: 'filmstrip', label: 'Filmstrip', words: 'Large slides in a row that scrolls sideways.' },
  { id: 'grid', label: 'Grid', words: 'Every slide as a numbered thumbnail.' },
  { id: 'featured', label: 'Featured', words: 'One slide large, its speaker notes beside it.' },
  { id: 'stack', label: 'Stack', words: 'Every slide full width, one under another.' },
  { id: 'split', label: 'Split', words: 'Your words on the left, the slideshow right.' },
];
export const INFOGRAPHIC_SHOW_CHOICES: ShowChoice<InfographicShow>[] = [
  { id: 'full', label: 'Full Width', words: 'The infographic across the width, whole.' },
  { id: 'framed', label: 'Framed', words: 'On a raised card, with its caption.' },
  { id: 'split', label: 'Split', words: 'Your words on the left, the infographic right.' },
  { id: 'scroll', label: 'Scroll Panel', words: 'A tall infographic in a panel that scrolls.' },
  { id: 'gallery', label: 'Gallery', words: 'Every page three across.' },
  { id: 'lightbox', label: 'Lightbox', words: 'Thumbnails that open full size.' },
];
export const CARDS_SORT_CHOICES: { id: CardsSort; label: string }[] = [
  { id: 'board', label: 'Board Order' },
  { id: 'title', label: 'Title' },
  { id: 'date', label: 'Date' },
  { id: 'newest', label: 'Newest' },
  { id: 'changed', label: 'Recently Changed' },
];
export const CARDS_COUNTS: { id: number; label: string }[] = [
  { id: 6, label: '6' },
  { id: 12, label: '12' },
  { id: 24, label: '24' },
  { id: 48, label: '48' },
  { id: 0, label: 'All' },
];
/** The diagram Shows that draw several tabs; the rest draw the first. */
export const MANY_TABS: readonly DiagramShow[] = ['gallery', 'tabs'];

const isOf = <T extends string>(list: ShowChoice<T>[], v: string | undefined): v is T =>
  list.some((c) => c.id === v);

type CardsLink = Extract<SectionSource, { kind: 'cards' }>;

/** A Cards link as the draft holds it: every choice, so an undo or someone else's change shows at once. */
const cardsLink = (source: CardsLink) => ({
  cardsShow: source.show,
  board: source.board ?? '',
  column: source.column ?? '',
  cardType: source.type ?? '',
  hideDone: !!source.hideDone,
  sort: source.sort,
  cardsCount: source.count,
  sheet: source.sheet ?? '',
  groupBy: source.groupBy ?? '',
  where: source.where ?? '',
  is: source.is ?? '',
  sortBy: source.sortBy ?? '',
  reverse: !!source.reverse,
  slots: { ...source.slots },
});

/** The Shows this draft may take: a sheet's rows are never done, so it has no Reminders. */
export const cardsShows = (d: Pick<ConnectDraft, 'sheet'>): ShowChoice<CardsShow>[] =>
  d.sheet ? CARDS_SHOW_CHOICES.filter((c) => showsRows(c.id)) : CARDS_SHOW_CHOICES;

/** Whether a Show draws its cards in groups. */
export const isGrouped = (show: CardsShow): boolean => GROUPED_SHOWS.includes(show);

/** The fields the draft maps from: its sheet's columns, else the plan's card fields. */
export function cardsFields(d: Pick<ConnectDraft, 'cardsOutline' | 'sheet'>): SlotField[] {
  if (!d.cardsOutline) return [];
  if (!d.sheet) return d.cardsOutline.fields;
  return d.cardsOutline.sheets.find((s) => s.id === d.sheet)?.columns ?? [];
}

const NO_SHEET = { sheet: '', groupBy: '', where: '', is: '', sortBy: '', reverse: false };

/** A choice made on a Cards draft, with what follows from it (connected-content.md "Field mapping"): another source
 *  starts its mapping again from the suggestions, and every slot the Show draws is then written by its field's id, never
 *  left to be picked later. Another Show keeps what is shown and starts its new parts as None. A chosen field that has gone is kept, so the panel can say so. */
export function cardsPatch(d: ConnectDraft, patch: Partial<ConnectDraft>): Partial<ConnectDraft> {
  const moved =
    (patch.sheet !== undefined && patch.sheet !== d.sheet) ||
    (patch.board !== undefined && !!d.sheet);
  const next: Partial<ConnectDraft> = {
    ...patch,
    ...(moved
      ? { ...NO_SHEET, sheet: patch.sheet ?? '', slots: {}, board: patch.board ?? '', column: '' }
      : {}),
  };
  const now = { ...d, ...next };
  if (now.sheet && !showsRows(now.cardsShow)) next.cardsShow = 'list';
  const fields = cardsFields(now);
  // Nothing to map to (the sheet is gone, or empty): what was chosen stays.
  if (fields.length) {
    const shown = moved ? {} : pinnedSlots(fields, d.slots, d.cardsShow);
    next.slots = pinnedSlots(fields, { ...shown, ...now.slots }, next.cardsShow ?? now.cardsShow);
  }
  return next;
}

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
    case 'diagram':
      return { diagramShow: source.show };
    case 'cards':
      return cardsLink(source);
    case 'deck':
      return { deckShow: source.show };
    case 'infographic':
      return { infographicShow: source.show };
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
    designShow: isOf(SITE_SHOW_CHOICES, preset) ? preset : 'gallery',
    diagramShow: isOf(DIAGRAM_SHOW_CHOICES, preset) ? preset : 'full',
    diagramChoices: [],
    diagramTabs: [],
    cardsShow: isOf(CARDS_SHOW_CHOICES, preset) ? preset : 'grid',
    cardsOutline: null,
    board: '',
    column: '',
    cardType: '',
    hideDone: false,
    sort: 'board',
    cardsCount: 12,
    ...NO_SHEET,
    slots: {},
    deckShow: isOf(DECK_SHOW_CHOICES, preset) ? preset : 'slideshow',
    slide: '',
    infographicShow: isOf(INFOGRAPHIC_SHOW_CHOICES, preset) ? preset : 'full',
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
  if (source.kind === 'diagram') {
    draft.diagramShow = source.show;
    draft.diagramTabs = [...source.tabs];
  }
  if (source.kind === 'cards') {
    Object.assign(draft, cardsLink(source));
  }
  if (source.kind === 'deck') {
    draft.deckShow = source.show;
    draft.slide = source.slide ?? '';
  }
  if (source.kind === 'infographic') draft.infographicShow = source.show;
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
    case 'diagram': {
      const tabs = MANY_TABS.includes(d.diagramShow)
        ? d.diagramTabs.slice(0, 12)
        : d.diagramTabs.slice(0, 1);
      if (!tabs.length) return null;
      return {
        kind,
        app: 'livediagram',
        itemId: p.itemId,
        name: p.name,
        tabs,
        show: d.diagramShow,
      };
    }
    case 'cards':
      return {
        kind,
        app: 'liveplanner',
        itemId: p.itemId,
        name: p.name,
        ...(d.sheet
          ? {
              sheet: d.sheet,
              ...(d.groupBy ? { groupBy: d.groupBy } : {}),
              ...(d.where && d.is.trim() ? { where: d.where, is: d.is.trim() } : {}),
              ...(d.sortBy ? { sortBy: d.sortBy } : {}),
              ...(d.sortBy && d.reverse ? { reverse: true as const } : {}),
              sort: 'board' as const,
            }
          : {
              ...(d.board ? { board: d.board } : {}),
              ...(d.board && d.column ? { column: d.column } : {}),
              ...(d.cardType ? { type: d.cardType } : {}),
              ...(d.hideDone ? { hideDone: true as const } : {}),
              sort: d.sort,
            }),
        count: d.cardsCount,
        ...(Object.keys(d.slots).length ? { slots: { ...d.slots } } : {}),
        show: d.cardsShow,
      };
    case 'deck':
      return {
        kind,
        app: 'livedocuments',
        itemId: p.itemId,
        name: p.name,
        ...(d.deckShow === 'featured' && d.slide ? { slide: d.slide } : {}),
        show: d.deckShow,
      };
    case 'infographic':
      return {
        kind,
        app: 'livedocuments',
        itemId: p.itemId,
        name: p.name,
        show: d.infographicShow,
      };
  }
}
