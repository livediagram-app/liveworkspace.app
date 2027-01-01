// A publish's connected content (docs/specs/050-connected-content/connected-content.md "Publishing", blueprint
// publish-api.md step 3): every connected source on a published page read again, as the person publishing, before
// anything is built. A source that can't be read stops the publish with the section's page and the reason; nothing
// goes live. The covers and the writing's pictures it read are pictures the site may publish, as the site's own
// placed pictures are.
import {
  isConnected,
  isCollectionRoute,
  sectionRoot,
  type ConnectedSection,
  type Site,
} from '@livesites/design/site';
import {
  CONNECTED_LIMITS,
  mapLimit,
  ReadFailure,
  sheetPicture,
  type ConnectedContent,
  type ConnectedCards,
  type ConnectedReader,
  SLOT_LABEL,
} from '@liveworkspace/connected-content';
import { CONNECTED_KIND_WORDS } from '@livesites/site-build';
import { SourceRefused } from './source-check';
import type { PublishProblem } from '@livesites/api-schema/publish';

/** The connected sections a publish reads: those on a page it writes (never a collection page's own). */
export function publishedConnected(site: Site): ConnectedSection[] {
  const written = new Set(site.pages.filter((p) => !isCollectionRoute(p.route)).map((p) => p.id));
  return site.sections.filter(
    (s): s is ConnectedSection => isConnected(s) && written.has(s.pageId),
  );
}

export type ConnectedRead = {
  content: Record<string, ConnectedContent>;
  /** One for each source and reason, however many sections share them. */
  problems: PublishProblem[];
  /** How many sections couldn't be read. */
  unread: number;
  /** The picture addresses the content draws: article covers, and the pictures in articles' and docs pages' writing. */
  pictures: string[];
  /** A sheet's pictures, on the web: fetched as anyone could, never trusted as the person's own media. */
  webPictures: string[];
  /** What the person should know that doesn't stop the publish: a part left empty by a deleted field. */
  warnings: PublishProblem[];
};

const LOST_WORDS = {
  where: 'shows no rows, as the column it is filtered by was deleted or hidden',
  groupBy: 'isn’t grouped, as the column it was grouped by was deleted or hidden',
  sortBy: 'is in the sheet’s own order, as the column it was sorted by was deleted or hidden',
} as const;

/** What a Cards section lost since it was set up, in a sentence, or null (connected-content.md "Field mapping"). */
function lostWords(read: ConnectedCards): string | null {
  const parts = (read.missing ?? []).map((slot) => SLOT_LABEL[slot]);
  const said = [
    ...(parts.length
      ? [
          `has no ${new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(parts)}, as the field chosen for ${parts.length === 1 ? 'it' : 'each'} was deleted or changed`,
        ]
      : []),
    ...(read.lost ?? []).map((k) => LOST_WORDS[k]),
  ];
  return said.length ? said.join(', and ') : null;
}

type Stop = {
  section: ConnectedSection;
  nodeId: string;
  route: string | null;
  reason: string;
  // A source a rule may not read (source-check.ts): said without its name.
  refused?: SourceRefused['why'];
};

const placeOf = (route: string | null) => (route === '/' ? 'the home page' : (route ?? 'a page'));

/** One problem for the sections that share a source and a reason, naming every page they are on
 *  (connected-content.md "Publishing"). Show Me opens the first of them on each page. */
function problemOf(stops: readonly Stop[]): PublishProblem {
  const { section, nodeId, route, reason, refused } = stops[0]!;
  const kind = CONNECTED_KIND_WORDS[section.kind];
  const name = section.source.name || 'its source';
  const perPage = new Map<string, number>();
  for (const s of stops) perPage.set(placeOf(s.route), (perPage.get(placeOf(s.route)) ?? 0) + 1);
  const many = stops.length > 1;
  const pages = [...perPage];
  const places = stops
    .filter((s, i) => stops.findIndex((o) => o.route === s.route) === i)
    .flatMap((s) => (s.route ? [{ route: s.route, nodeId: s.nodeId }] : []));
  const where =
    pages.length === 1
      ? ` on ${pages[0]![0]}`
      : `, ${new Intl.ListFormat('en-GB').format(pages.map(([page, n]) => `${n} on ${page}`))},`;
  const at = {
    route: pages.length === 1 ? route : null,
    nodeId,
    ...(pages.length > 1 ? { places } : {}),
    blocking: true,
  };
  const who = `${many ? `${stops.length} ${kind} sections` : `The ${kind} section`}${where}`;
  if (refused)
    return {
      ...at,
      code: 'connected_not_by_hand',
      message:
        refused === 'new'
          ? `${who} ${many ? 'show' : 'shows'} something new that hasn’t been published by hand yet. Publish once by hand, and the rule can take it from there.`
          : `${who} couldn’t be checked, so nothing was published. Try again.`,
    };
  return {
    ...at,
    code: 'connected_unreadable',
    message: `${who} couldn’t read ${name}. ${reason}${reason === SIGN_IN || reason === TRY_AGAIN ? '' : ` Open it, or disconnect the ${many ? 'sections' : 'section'}.`}`,
  };
}
const SIGN_IN = 'Sign in to publish connected content.';
const TRY_AGAIN = 'Try again.';

export async function readConnected(
  site: Site,
  reader: ConnectedReader | null,
): Promise<ConnectedRead> {
  const sections = publishedConnected(site);
  const content: Record<string, ConnectedContent> = {};
  const stops = new Map<string, Stop>();
  const warnings: PublishProblem[] = [];
  const pictures = new Set<string>();
  const webPictures = new Set<string>();
  if (!sections.length)
    return { content, problems: [], unread: 0, pictures: [], webPictures: [], warnings };
  const routeOf = new Map(site.pages.map((p) => [p.id, p.route] as const));
  await mapLimit(sections, CONNECTED_LIMITS.concurrency, async (section) => {
    const route = routeOf.get(section.pageId) ?? null;
    const where = placeOf(route);
    const stop = (reason: string, refused?: SourceRefused['why']) =>
      stops.set(section.id, {
        section,
        nodeId: sectionRoot(site, section).id,
        route,
        reason,
        ...(refused ? { refused } : {}),
      });
    if (!reader) {
      stop(SIGN_IN);
      return;
    }
    try {
      const s = section.source;
      // A deck's notes are read only for Featured (connected-content.md "Slides").
      const read = await reader.read(
        s.kind === 'deck' ? { ...s, featured: s.show === 'featured' } : s,
      );
      content[section.id] = read;
      const add = (src: string) => {
        if (!src.startsWith('data:')) pictures.add(src);
      };
      if (read.kind === 'articles')
        for (const a of read.articles) {
          if (a.cover) add(a.cover.src);
          for (const src of a.pictures ?? []) add(src);
        }
      if (read.kind === 'docs')
        for (const p of read.pages) for (const src of p.pictures ?? []) add(src);
      // A card's pictures: its Image fields' and its cover attachment's addresses.
      if (read.kind === 'cards') {
        const pictured = new Set(
          read.fields
            .filter((f) => f.kind === 'image' || f.kind === 'attachments')
            .map((f) => f.id),
        );
        for (const c of read.cards)
          for (const [id, v] of Object.entries(c.values))
            if (pictured.has(id) && typeof v === 'string') {
              // A sheet's cell is typed by anyone who can edit it, so it never names one of our own pictures.
              if (s.kind === 'cards' && s.sheet) {
                if (sheetPicture(v)) webPictures.add(v);
              } else if (v.startsWith('/api/images/')) add(v);
            }
        const lost = lostWords(read);
        if (lost)
          warnings.push({
            code: 'connected_field_missing',
            route,
            message: `The ${CONNECTED_KIND_WORDS[section.kind]} section on ${where} ${lost}. Choose another in its settings.`,
            blocking: false,
          });
      }
    } catch (err) {
      stop(
        err instanceof ReadFailure ? err.message : TRY_AGAIN,
        err instanceof SourceRefused ? err.why : undefined,
      );
    }
  });
  // In the site's order, whichever read answered first.
  const groups = new Map<string, Stop[]>();
  for (const section of sections) {
    const stop = stops.get(section.id);
    if (!stop) continue;
    // One refused is grouped by kind alone: that two show the same item is not said either.
    const key = JSON.stringify(
      stop.refused
        ? [section.kind, stop.refused]
        : [section.kind, section.source.itemId, section.source.name, stop.reason],
    );
    groups.set(key, [...(groups.get(key) ?? []), stop]);
  }
  return {
    content,
    problems: [...groups.values()].map(problemOf),
    unread: stops.size,
    pictures: [...pictures],
    webPictures: [...webPictures],
    warnings,
  };
}
