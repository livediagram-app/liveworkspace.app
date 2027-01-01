// Connect Content's words and links out (docs/specs/050-connected-content/connected-content.md "Connect Content"):
// each kind's app, its empty list, the sentence on making it public, and where its source opens.
import type { ConnectedSectionKind, SectionSource } from '@livesites/design/site';
import { CONNECTED_LIMITS } from '@liveworkspace/connected-content';
import { APP_ITEMS, siteOfApp, siteUrlHere } from '@liveworkspace/sites';

export const KIND_APP = {
  articles: 'livedocuments',
  docs: 'liveknowledge',
  form: 'liveplanner',
  design: 'livedesign',
  diagram: 'livediagram',
  cards: 'liveplanner',
  deck: 'livedocuments',
  infographic: 'livedocuments',
} as const satisfies Record<ConnectedSectionKind, string>;

export const SHEET_LINE =
  'Fill this section from your other apps. It updates when the source changes.';

export const SEARCH_LABEL: Record<ConnectedSectionKind, string> = {
  articles: 'Search Articles',
  docs: 'Search Knowledgebases',
  form: 'Search Plans',
  design: 'Search livedesign',
  diagram: 'Search Diagrams',
  cards: 'Search Plans',
  deck: 'Search Slide Decks',
  infographic: 'Search Infographics',
};

/** The list's own name, for a screen reader. */
export const LIST_LABEL: Record<ConnectedSectionKind, string> = {
  articles: 'Your Articles',
  docs: 'Your Knowledgebases',
  form: 'Your Plans',
  design: 'Your Work in livedesign',
  diagram: 'Your Diagrams',
  cards: 'Your Plans',
  deck: 'Your Slide Decks',
  infographic: 'Your Infographics',
};

export const EMPTY: Record<ConnectedSectionKind, { title: string; line: string; action: string }> =
  {
    articles: {
      title: 'No Articles Yet',
      line: 'Articles you write in livedocuments show here.',
      action: 'Write One in livedocuments',
    },
    docs: {
      title: 'No Knowledgebases Yet',
      line: 'Knowledgebases you keep in liveknowledge show here.',
      action: 'Start One in liveknowledge',
    },
    form: {
      title: 'No Published Forms Yet',
      line: 'Publish a form in liveplanner and it shows here.',
      action: 'Open liveplanner',
    },
    design: {
      title: 'Nothing in livedesign Yet',
      line: 'What you make in livedesign shows here.',
      action: 'Start One in livedesign',
    },
    diagram: {
      title: 'No Diagrams Yet',
      line: 'Diagrams you draw in livediagram show here.',
      action: 'Draw One in livediagram',
    },
    cards: {
      title: 'No Plans Yet',
      line: 'Plans you keep in liveplanner show here, with their cards and sheets.',
      action: 'Start One in liveplanner',
    },
    deck: {
      title: 'No Slide Decks Yet',
      line: 'Slide decks you make in livedocuments show here.',
      action: 'Make One in livedocuments',
    },
    infographic: {
      title: 'No Infographics Yet',
      line: 'Infographics you make in livedocuments show here.',
      action: 'Make One in livedocuments',
    },
  };

/** The sentence under the preview: publishing makes what it shows public. */
export function publicSentence(
  source: Pick<SectionSource, 'kind'> & { folder?: true; sheet?: string },
): string {
  const what =
    source.kind === 'articles'
      ? source.folder
        ? 'these articles'
        : 'this article'
      : source.kind === 'docs'
        ? 'these knowledgebase pages'
        : source.kind === 'form'
          ? 'this form'
          : source.kind === 'diagram'
            ? 'this diagram'
            : source.kind === 'cards'
              ? source.sheet
                ? 'these rows'
                : 'these cards'
              : source.kind === 'deck'
                ? 'these slides'
                : source.kind === 'infographic'
                  ? 'this infographic'
                  : 'these design pages';
  return `Publishing shows ${what} to anyone who visits the site.`;
}

/** A source changed since the last publish, as the canvas and the Publish sheet say it. */
export function updatedWords(kind: ConnectedSectionKind): string {
  return `Updated in ${KIND_APP[kind]} since you published`;
}

/** The toast Disconnect shows: the source by name, and what the section became. */
export function disconnectToast(
  source: Pick<SectionSource, 'kind' | 'name'> & { sheet?: string },
): string {
  const name = source.name.trim();
  const shown = name.length > 40 ? `${name.slice(0, 39).trimEnd()}…` : name;
  const what =
    source.kind === 'articles'
      ? 'Its posts are cards you can edit.'
      : source.kind === 'docs'
        ? 'Its pages are links you can edit.'
        : source.kind === 'form'
          ? 'It points to the form’s own page.'
          : source.kind === 'cards'
            ? `Its ${source.sheet ? 'rows' : 'cards'} are items you can edit.`
            : source.kind === 'diagram'
              ? 'Its tabs are a gallery to fill.'
              : source.kind === 'deck'
                ? 'Its slides are a gallery to fill.'
                : 'Its pages are a gallery to fill.';
  return `${shown ? `“${shown}”` : 'The section'} disconnected. ${what}`;
}

/** How many of a Cards section's matches it shows, when it isn't all of them (connected-content.md "How much is read"). */
export function cutWords(shown: number, total: number, count: number): string | null {
  if (total <= shown) return null;
  const { cards: most } = CONNECTED_LIMITS;
  return count === 0 || count >= most
    ? `Showing the first ${most} of ${total.toLocaleString('en-GB')}. A section shows up to ${most}.`
    : `Showing ${shown} of ${total.toLocaleString('en-GB')}.`;
}

/** The app's own address here (its live, staging or local origin). */
export function appHome(kind: ConnectedSectionKind): string {
  return siteUrlHere(siteOfApp(KIND_APP[kind]));
}

/** Where a source opens in its app: the item, or for a folder of articles livedocuments itself. */
export function sourceHref(source: SectionSource): string {
  const app = KIND_APP[source.kind];
  if (source.kind === 'articles' && source.folder) return appHome(source.kind);
  return `${appHome(source.kind)}${APP_ITEMS[app].itemPath}${encodeURIComponent(source.itemId)}`;
}

/** A plan in liveplanner, on one of its tabs (a form's) when named. */
export function planTabHref(planId: string, tabId?: string): string {
  const plan = `${appHome('form')}${APP_ITEMS.liveplanner.itemPath}${encodeURIComponent(planId)}`;
  return tabId ? `${plan}#t=${encodeURIComponent(tabId)}` : plan;
}
