// Pictures other apps draw of their items (livesites/docs/specs/050-connected-content/connected-content.md "Diagrams",
// "Slides", "Infographics"; blueprint reads-and-publish.md "The calls"): a livediagram diagram's tabs, a livedocuments
// deck's slides and an infographic's pages, each the app's own `render.svg`, held as a `data:` address. Every read is
// the person's, through the reader's grant and the app's existing reads.
import {
  CONNECTED_LIMITS,
  ITEMS_SEGMENT,
  ReadFailure,
  type ConnectedApp,
  type ConnectedDeck,
  type ConnectedDiagram,
  type ConnectedInfographic,
  type ConnectedPicture,
  type ConnectedSlide,
  type SourceRef,
} from './types';
import { contentVersion } from './version';

/** What the reader lends these reads: its grant, its guarded GETs and its JSON reading. */
export type AppReads = {
  grantFor(itemId: string, noun: string): Promise<string>;
  appGet(app: ConnectedApp, path: string, grant: string | null, noun: string): Promise<Response>;
  json<T>(res: Response): Promise<T>;
  tabs(
    app: ConnectedApp,
    id: string,
    grant: string,
    noun: string,
  ): Promise<{ id: string; name: string; kind: string | null }[]>;
  tab(app: ConnectedApp, id: string, tabId: string, grant: string, noun: string): Promise<object>;
  mapLimit<T, R>(
    items: readonly T[],
    limit: number,
    fn: (item: T, i: number) => Promise<R>,
  ): Promise<R[]>;
};

export const itemPathOf = (app: ConnectedApp, id: string) =>
  `/api/${ITEMS_SEGMENT[app]}/${encodeURIComponent(id)}`;

/** An SVG's drawn size from its width and height, else its viewBox, else 1280 by 800. */
export function svgSize(svg: string): { width: number; height: number } {
  const open = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? '';
  const attr = (name: string) => {
    const m = new RegExp(`\\s${name}="([\\d.]+)(?:px)?"`, 'i').exec(open);
    return m ? Number(m[1]) : Number.NaN;
  };
  let width = attr('width');
  let height = attr('height');
  if (!(width > 0 && height > 0)) {
    const vb = /viewBox="[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)"/i.exec(open);
    width = vb ? Number(vb[1]) : 1280;
    height = vb ? Number(vb[2]) : 800;
  }
  return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) };
}

export function base64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** An SVG the app drew, as a picture; null when it is none or too large. */
export function svgPicture(svg: string, id: string, name: string): ConnectedPicture | null {
  if (!svg.includes('<svg') || svg.length > CONNECTED_LIMITS.designBytes) return null;
  const size = svgSize(svg);
  return { id, name, src: `data:image/svg+xml;base64,${base64(svg)}`, ...size };
}

/** One drawing: a part that is gone or can't be drawn is left out; an app that didn't answer fails the read. */
async function drawn(
  r: AppReads,
  app: ConnectedApp,
  path: string,
  grant: string,
  noun: string,
  id: string,
  name: string,
): Promise<ConnectedPicture | null> {
  try {
    const res = await r.appGet(app, path, grant, noun);
    return svgPicture(await res.text(), id, name);
  } catch (err) {
    if (err instanceof ReadFailure && err.code !== 'unavailable') return null;
    throw err;
  }
}

const tabName = (t: { name?: unknown }, i: number) =>
  typeof t.name === 'string' && t.name.trim() ? t.name.trim() : `Tab ${i + 1}`;

/** A diagram's tabs, in its order, for Connect Content's choice. */
export async function diagramTabsOf(
  r: AppReads,
  diagramId: string,
): Promise<{ id: string; name: string }[]> {
  const grant = await r.grantFor(diagramId, 'diagram');
  const tabs = await r.tabs('livediagram', diagramId, grant, 'diagram');
  return tabs.map((t, i) => ({ id: t.id, name: tabName(t, i) }));
}

export async function readDiagram(
  r: AppReads,
  source: Extract<SourceRef, { kind: 'diagram' }>,
  name: string,
): Promise<ConnectedDiagram> {
  const grant = await r.grantFor(source.itemId, 'diagram');
  const listed = (await r.tabs('livediagram', source.itemId, grant, 'diagram')).map((t, i) => ({
    id: t.id,
    name: tabName(t, i),
  }));
  const wanted = source.tabs
    .map((id) => listed.find((t) => t.id === id))
    .filter((t): t is { id: string; name: string } => !!t)
    .slice(0, CONNECTED_LIMITS.diagramTabs);
  const base = itemPathOf('livediagram', source.itemId);
  const drawnTabs = await r.mapLimit(wanted, CONNECTED_LIMITS.concurrency, (t) =>
    drawn(
      r,
      'livediagram',
      `${base}/tabs/${encodeURIComponent(t.id)}/render.svg`,
      grant,
      'diagram',
      t.id,
      t.name,
    ),
  );
  const content: ConnectedDiagram = {
    kind: 'diagram',
    name,
    tabs: drawnTabs.filter((p): p is ConnectedPicture => p !== null),
    version: '',
  };
  content.version = contentVersion(content);
  return content;
}

type StoredPage = { id?: unknown; kind?: unknown; name?: unknown };
type StoredSlide = {
  id?: unknown;
  name?: unknown;
  tabId?: unknown;
  pageId?: unknown;
  notes?: unknown;
  noteCards?: unknown;
  hidden?: unknown;
};

/** A tab's pages as stored (an empty list is the one default page). */
function pagesOfTab(tab: object): { id: string; kind: string | null; name: string | null }[] {
  const raw = (tab as { pages?: unknown }).pages;
  if (!Array.isArray(raw)) return [];
  return (raw as StoredPage[])
    .filter((p) => p && typeof p.id === 'string')
    .map((p) => ({
      id: p.id as string,
      kind: typeof p.kind === 'string' ? p.kind : null,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : null,
    }));
}

/** A slide's speaker notes: its note cards' text joined by a blank line, else its older `notes`. */
export function slideNotes(slide: StoredSlide): string {
  if (Array.isArray(slide.noteCards))
    return (slide.noteCards as { text?: unknown }[])
      .map((c) => (typeof c?.text === 'string' ? c.text.trim() : ''))
      .filter(Boolean)
      .join('\n\n');
  return typeof slide.notes === 'string' ? slide.notes.trim() : '';
}

/** The deck's slides from the document's `presentation` (livedocuments' `StoredPresentation`, `{ decks: [{ slides }] }`,
 *  serialised): its first deck's page slides, hidden ones left out. */
function deckSlides(presentation: unknown): StoredSlide[] {
  if (typeof presentation !== 'string' || !presentation) return [];
  try {
    const parsed = JSON.parse(presentation) as { decks?: { slides?: StoredSlide[] }[] };
    const slides = parsed.decks?.[0]?.slides;
    if (!Array.isArray(slides)) return [];
    return slides.filter(
      (s) => s && s.hidden !== true && typeof s.tabId === 'string' && typeof s.pageId === 'string',
    );
  } catch {
    return [];
  }
}

export async function readDeck(
  r: AppReads,
  source: Extract<SourceRef, { kind: 'deck' }> & { show?: string },
  name: string,
): Promise<ConnectedDeck> {
  const noun = 'slide deck';
  const grant = await r.grantFor(source.itemId, noun);
  const base = itemPathOf('livedocuments', source.itemId);
  const meta = await r.json<{ document?: { presentation?: unknown } }>(
    await r.appGet('livedocuments', base, grant, noun),
  );
  const featured = source.featured === true || source.show === 'featured';
  const tabs = await r.tabs('livedocuments', source.itemId, grant, noun);
  const pagesByTab = new Map<string, ReturnType<typeof pagesOfTab>>();
  const pagesOf = async (tabId: string) => {
    let pages = pagesByTab.get(tabId);
    if (!pages) {
      pages = pagesOfTab(await r.tab('livedocuments', source.itemId, tabId, grant, noun));
      pagesByTab.set(tabId, pages);
    }
    return pages;
  };
  // The deck's slides in its order; a deck with none of a page's is the first tab's slide pages in page order.
  type Planned = {
    tabId: string;
    page: number;
    pageId: string;
    name: string | null;
    notes: string;
  };
  const planned: Planned[] = [];
  const known = new Set(tabs.map((t) => t.id));
  for (const s of deckSlides(meta.document?.presentation)) {
    if (planned.length >= CONNECTED_LIMITS.slides) break;
    const tabId = s.tabId as string;
    if (!known.has(tabId)) continue;
    const pages = await pagesOf(tabId);
    const at = pages.findIndex((p) => p.id === s.pageId);
    if (at < 0) continue;
    const own = typeof s.name === 'string' && s.name.trim() ? s.name.trim() : null;
    planned.push({
      tabId,
      page: at + 1,
      pageId: s.pageId as string,
      name: own ?? pages[at]!.name,
      notes: slideNotes(s),
    });
  }
  if (!planned.length && tabs[0]) {
    const pages = await pagesOf(tabs[0].id);
    pages.forEach((p, i) => {
      if (p.kind === 'slide' && planned.length < CONNECTED_LIMITS.slides)
        planned.push({ tabId: tabs[0]!.id, page: i + 1, pageId: p.id, name: p.name, notes: '' });
    });
  }
  const total = planned.length;
  const slides = await r.mapLimit(planned, CONNECTED_LIMITS.concurrency, async (s, i) => {
    const pic = await drawn(
      r,
      'livedocuments',
      `${base}/tabs/${encodeURIComponent(s.tabId)}/render.svg?page=${s.page}`,
      grant,
      noun,
      s.pageId,
      s.name ?? `Slide ${i + 1} of ${total}`,
    );
    if (!pic) return null;
    const slide: ConnectedSlide = { ...pic };
    if (featured && s.notes) slide.notes = s.notes.slice(0, 4000);
    return slide;
  });
  const content: ConnectedDeck = {
    kind: 'deck',
    name,
    slides: slides.filter((s): s is ConnectedSlide => s !== null),
    version: '',
  };
  content.version = contentVersion(content);
  return content;
}

export async function readInfographic(
  r: AppReads,
  source: Extract<SourceRef, { kind: 'infographic' }>,
  name: string,
): Promise<ConnectedInfographic> {
  const noun = 'infographic';
  const grant = await r.grantFor(source.itemId, noun);
  const base = itemPathOf('livedocuments', source.itemId);
  const first = (await r.tabs('livedocuments', source.itemId, grant, noun))[0];
  if (!first) throw new ReadFailure('gone', 'This infographic has nothing in it yet.');
  const pages = pagesOfTab(await r.tab('livedocuments', source.itemId, first.id, grant, noun));
  // A page nobody has chosen a kind for is an infographic page.
  const wanted = pages
    .map((p, i) => ({ ...p, page: i + 1 }))
    .filter((p) => p.kind === null || p.kind === 'infographic')
    .slice(0, CONNECTED_LIMITS.infographicPages);
  const drawnPages = await r.mapLimit(wanted, CONNECTED_LIMITS.concurrency, (p, i) =>
    drawn(
      r,
      'livedocuments',
      `${base}/tabs/${encodeURIComponent(first.id)}/render.svg?page=${p.page}`,
      grant,
      noun,
      p.id,
      p.name ?? (wanted.length > 1 ? `${name || 'Infographic'} ${i + 1}` : name || 'Infographic'),
    ),
  );
  const content: ConnectedInfographic = {
    kind: 'infographic',
    name,
    pages: drawnPages.filter((p): p is ConnectedPicture => p !== null),
    version: '',
  };
  content.version = contentVersion(content);
  return content;
}
