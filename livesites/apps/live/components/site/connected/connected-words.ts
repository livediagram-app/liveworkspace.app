// Connect Content's words and links out (docs/specs/050-connected-content/connected-content.md "Connect Content"):
// each kind's app, its empty list, the sentence on making it public, and where its source opens.
import type { ConnectedSectionKind, SectionSource } from '@livesites/design/site';
import { APP_ITEMS, siteOfApp, siteUrlHere } from '@liveworkspace/sites';

export const KIND_APP = {
  articles: 'livedocuments',
  docs: 'liveknowledge',
  form: 'liveplanner',
  design: 'livedesign',
} as const satisfies Record<ConnectedSectionKind, string>;
export type ConnectedAppName = (typeof KIND_APP)[ConnectedSectionKind];

export const SHEET_LINE =
  'Fill this section from your other apps. It updates when the source changes.';

export const SEARCH_LABEL: Record<ConnectedSectionKind, string> = {
  articles: 'Search Articles',
  docs: 'Search Knowledgebases',
  form: 'Search Plans',
  design: 'Search livedesign',
};

/** The list's own name, for a screen reader. */
export const LIST_LABEL: Record<ConnectedSectionKind, string> = {
  articles: 'Your Articles',
  docs: 'Your Knowledgebases',
  form: 'Your Plans',
  design: 'Your Work in livedesign',
};

export const EMPTY: Record<ConnectedSectionKind, { title: string; line: string; action: string }> =
  {
    articles: {
      title: 'No articles yet',
      line: 'Articles you write in livedocuments show here.',
      action: 'Write One in livedocuments',
    },
    docs: {
      title: 'No knowledgebases yet',
      line: 'Knowledgebases you keep in liveknowledge show here.',
      action: 'Start One in liveknowledge',
    },
    form: {
      title: 'No published forms yet',
      line: 'Publish a form in liveplanner and it shows here.',
      action: 'Open liveplanner',
    },
    design: {
      title: 'Nothing in livedesign yet',
      line: 'What you make in livedesign shows here.',
      action: 'Start One in livedesign',
    },
  };

/** The sentence under the preview: publishing makes what it shows public. */
export function publicSentence(source: Pick<SectionSource, 'kind'> & { folder?: true }): string {
  const what =
    source.kind === 'articles'
      ? source.folder
        ? 'these articles'
        : 'this article'
      : source.kind === 'docs'
        ? 'these knowledgebase pages'
        : source.kind === 'form'
          ? 'this form'
          : 'these design pages';
  return `Publishing shows ${what} to anyone who visits the site.`;
}

/** A source changed since the last publish, as the canvas and the Publish sheet say it. */
export function updatedWords(kind: ConnectedSectionKind): string {
  return `Updated in ${KIND_APP[kind]} since you published`;
}

/** The toast Disconnect shows: the source by name, and what the section became. */
export function disconnectToast(source: Pick<SectionSource, 'kind' | 'name'>): string {
  const name = source.name.trim();
  const shown = name.length > 40 ? `${name.slice(0, 39).trimEnd()}…` : name;
  const what =
    source.kind === 'articles'
      ? 'Its posts are cards you can edit.'
      : source.kind === 'docs'
        ? 'Its pages are links you can edit.'
        : source.kind === 'form'
          ? 'It points to the form’s own page.'
          : 'Its pages are a gallery to fill.';
  return `${shown ? `“${shown}”` : 'The section'} disconnected. ${what}`;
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
