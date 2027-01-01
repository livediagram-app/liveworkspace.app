// Reading another app's item for display, as the person (reads-and-publish.md "The reader"): the person's own grant
// from the index, then the item's app's existing reads with that grant. Everything it reaches is passed in, so a
// Worker binds the index and the apps, and tests pass fakes. It never holds a key of another app.
import { articleFlowOf, articleOf, coverOf, type ArticleItem } from './articles';
import { docsPagesOf, docsTree, type TreeRow } from './docs';
import { zoneFiguresOf } from './figures';
import { formOf, type PublicFormAnswer } from './forms';
import {
  cardsOutlineOf,
  readCardPictureIds,
  readCards,
  readPlanOutline,
  type CardsOutline,
} from './cards';
import { readSheetChoices, readSheetRows } from './sheet-rows';
import {
  base64,
  diagramTabsOf,
  readDeck,
  readDiagram,
  readInfographic,
  svgSize,
  type AppReads,
} from './pictures';
import {
  CONNECTED_APPS,
  CONNECTED_LIMITS,
  ITEMS_SEGMENT,
  ReadFailure,
  type ConnectedApp,
  type ConnectedArticle,
  type ConnectedContent,
  type ConnectedDesignPage,
  type ConnectedKind,
  type ListedSource,
  type SourceRef,
} from './types';
import { contentVersion } from './version';

export type ReaderDeps = {
  /** The index (`/api/index/...`), asked with the person's own token. */
  index: (path: string, init?: RequestInit) => Promise<Response>;
  /** A source app's api (`/api/...`). The reader adds the grant (`X-Index-Grant`) where one is needed. */
  app: (app: ConnectedApp, path: string, init?: RequestInit) => Promise<Response>;
  /** Account names by id, for an article's author; absent names no author. */
  names?: (ids: readonly string[]) => Promise<Record<string, string>>;
  now?: () => number;
};

export type FormChoice = { tabId: string; name: string; code: string; open: boolean };
/** A card type a plan's boards show, with the columns (statuses) its cards can be seen in: where a livesites Contact
 *  form may make its cards (liveplanner's GET /api/projects/:id/card-targets). */
export type CardTargetChoice = {
  id: string;
  label: string;
  columns: { status: string; name: string }[];
};
export type DesignPageChoice = { id: string; name: string; kind: string | null };

export type ConnectedReader = {
  list(kind: ConnectedKind, options?: { q?: string; folder?: string }): Promise<ListedSource[]>;
  forms(planId: string): Promise<FormChoice[]>;
  /** How many responses a plan's form holds, and how many of them the person has not seen in liveplanner. */
  formAnswers(planId: string, tabId: string): Promise<{ responses: number; unseen: number }>;
  /** The card types and columns of a plan the person edits whole, for a Contact form's cards. */
  cardTargets(planId: string): Promise<CardTargetChoice[]>;
  designPages(designId: string): Promise<{ tabId: string; pages: DesignPageChoice[] }>;
  /** A design's first tab as stored (its pages and elements), for Start a Site's From a livedesign Wireframe. */
  designTab(designId: string): Promise<{ tabId: string; tab: object }>;
  /** A livediagram diagram's tabs, in its order, for Connect Content's choice. */
  diagramTabs(diagramId: string): Promise<{ id: string; name: string }[]>;
  /** A plan's boards, card types and sheets, and the fields and columns a Cards section may show: never a value. */
  cardsOutline(planId: string): Promise<CardsOutline>;
  /** The media ids a plan's cards show as pictures: what the editor may show of the media service for that plan. */
  cardPictureIds(planId: string): Promise<string[]>;
  /** `show`, a link's Show, lets a deck's read keep its notes for Featured. */
  read(source: SourceRef & { name?: string; show?: string }): Promise<ConnectedContent>;
  /** The gallery ids an article places (its cover and its writing's pictures), or with `tabId` a knowledgebase page's
   *  writing's, read with the person's grant: what the editor may show of the media service for that item. */
  pictureIds(itemId: string, tabId?: string): Promise<string[]>;
};

type IndexItem = {
  id: string;
  app: string;
  kind?: string;
  title: string;
  ownerId: string;
  folderId: string | null;
  createdAt: number;
  updatedAt: number;
  trashedAt?: number | null;
  archivedAt?: number | null;
  summary?: { pageKind?: unknown; pages?: unknown; [k: string]: unknown };
};

const unavailable = (app: ConnectedApp) =>
  new ReadFailure('unavailable', `${app} didn’t answer. Try again.`);

/** `fn` over `items`, at most `limit` at once, answers in the items' order. */
export async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const out = new Array<R>(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]!, i);
    }
  });
  await Promise.all(workers);
  return out;
}

async function bodyOf<T>(res: Response): Promise<T> {
  try {
    return (await res.json()) as T;
  } catch {
    throw new ReadFailure('unavailable', 'The answer couldn’t be read. Try again.');
  }
}

export function connectedReader(deps: ReaderDeps): ConnectedReader {
  const signal = () => AbortSignal.timeout(CONNECTED_LIMITS.timeoutMs);
  const grants = new Map<string, { grant: string; until: number }>();
  const now = deps.now ?? Date.now;

  async function index(path: string, init: RequestInit = {}): Promise<Response> {
    let res: Response;
    try {
      res = await deps.index(path, { ...init, signal: signal() });
    } catch {
      throw new ReadFailure('unavailable', 'Your Explorer didn’t answer. Try again.');
    }
    if (res.status === 401) throw new ReadFailure('signed_out', 'Sign in to connect content.');
    return res;
  }

  /** The person's grant on an item: refused, gone or out of reach is a ReadFailure. */
  async function grantFor(itemId: string, noun: string): Promise<string> {
    const kept = grants.get(itemId);
    if (kept && kept.until > now()) return kept.grant;
    const res = await index(`/api/index/items/${encodeURIComponent(itemId)}/grant`, {
      method: 'POST',
    });
    if (res.status === 409)
      throw new ReadFailure(
        'gone',
        `This ${noun} is archived. Move it out of Archived to show it.`,
      );
    if (!res.ok)
      throw new ReadFailure(
        res.status >= 500 ? 'unavailable' : 'no_access',
        res.status >= 500
          ? 'Your Explorer didn’t answer. Try again.'
          : `You can’t open this ${noun}.`,
      );
    const body = await bodyOf<{ grant?: string; expiresAt?: number; trashed?: boolean }>(res);
    if (body.trashed) throw new ReadFailure('gone', `This ${noun} is in the Trash.`);
    if (typeof body.grant !== 'string')
      throw new ReadFailure('no_access', `You can’t open this ${noun}.`);
    // The index answers `expiresAt` in seconds or ms; either way a minute before it.
    const raw = typeof body.expiresAt === 'number' ? body.expiresAt : 0;
    const expires = raw > 0 && raw < 1e12 ? raw * 1000 : raw || now() + 600_000;
    grants.set(itemId, { grant: body.grant, until: expires - 60_000 });
    return body.grant;
  }

  async function appGet(
    app: ConnectedApp,
    path: string,
    grant: string | null,
    noun: string,
  ): Promise<Response> {
    let res: Response;
    try {
      res = await deps.app(app, path, {
        headers: grant ? { 'X-Index-Grant': grant } : {},
        signal: signal(),
      });
    } catch {
      throw unavailable(app);
    }
    if (res.status >= 500) throw unavailable(app);
    if (res.status === 404 || res.status === 410)
      throw new ReadFailure('gone', `This ${noun} isn’t there any more.`);
    if (!res.ok) throw new ReadFailure('no_access', `You can’t open this ${noun}.`);
    return res;
  }

  const itemPath = (app: ConnectedApp, id: string) =>
    `/api/${ITEMS_SEGMENT[app]}/${encodeURIComponent(id)}`;

  async function listItems(query: Record<string, string>): Promise<IndexItem[]> {
    // `search` is everything the person can open, items they were only sent a link to included; a folder's list is all.
    const view = query.folder ? 'all' : 'search';
    const qs = new URLSearchParams({ view, limit: '60', ...query });
    const res = await index(`/api/index/items?${qs}`);
    if (!res.ok) throw new ReadFailure('unavailable', 'Your Explorer couldn’t be read. Try again.');
    const body = await bodyOf<{ items?: IndexItem[] }>(res);
    // An archived item can't be shown until it is moved out (its grant says so).
    return (body.items ?? []).filter((i) => !i.trashedAt && !i.archivedAt);
  }

  async function lookup(ids: readonly string[]): Promise<IndexItem[]> {
    const res = await index('/api/index/items/lookup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids }),
    });
    if (!res.ok) throw new ReadFailure('no_access', 'You can’t open this article.');
    const body = await bodyOf<{ items?: IndexItem[] }>(res);
    return (body.items ?? []).filter((i) => !i.trashedAt);
  }

  const isArticle = (i: IndexItem) => i.summary?.pageKind === 'article';

  async function authorsOf(items: readonly IndexItem[]): Promise<Record<string, string>> {
    if (!deps.names) return {};
    try {
      return await deps.names([...new Set(items.map((i) => i.ownerId))]);
    } catch {
      return {};
    }
  }

  async function itemTabs(app: ConnectedApp, id: string, grant: string, noun: string) {
    const res = await appGet(app, `${itemPath(app, id)}/tabs`, grant, noun);
    const body = await bodyOf<{ tabs?: { id: string; name: string; kind: string | null }[] }>(res);
    return body.tabs ?? [];
  }

  async function tabOf(
    app: ConnectedApp,
    id: string,
    tabId: string,
    grant: string,
    noun: string,
  ): Promise<object> {
    const res = await appGet(
      app,
      `${itemPath(app, id)}/tabs/${encodeURIComponent(tabId)}`,
      grant,
      noun,
    );
    const body = await bodyOf<{ tab?: unknown }>(res);
    if (!body.tab || typeof body.tab !== 'object')
      throw new ReadFailure('gone', `This ${noun} isn’t there any more.`);
    return body.tab;
  }

  async function readArticles(
    source: Extract<SourceRef, { kind: 'articles' }>,
    name: string,
  ): Promise<ConnectedContent> {
    const items = source.folder
      ? (await listItems({ app: 'livedocuments', folder: source.itemId })).filter(isArticle)
      : await lookup([source.itemId]);
    if (!source.folder && items.length === 0)
      throw new ReadFailure('no_access', 'You can’t open this article.');
    const newest = [...items]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, CONNECTED_LIMITS.articles);
    const names = await authorsOf(newest);
    const read = await mapLimit(newest, CONNECTED_LIMITS.concurrency, async (item) => {
      try {
        const grant = await grantFor(item.id, 'article');
        const tabs = await itemTabs('livedocuments', item.id, grant, 'article');
        const first = tabs[0];
        if (!first) return null;
        return { item, tab: await tabOf('livedocuments', item.id, first.id, grant, 'article') };
      } catch (err) {
        // One article of a folder that can't be read is left out; a single article's failure is the read's.
        if (source.folder && err instanceof ReadFailure && err.code !== 'unavailable') return null;
        throw err;
      }
    });
    const taken = new Set<string>();
    const articles: ConnectedArticle[] = [];
    for (const r of read) {
      if (!r) continue;
      const meta: ArticleItem = {
        id: r.item.id,
        title: r.item.title,
        createdAt: r.item.createdAt,
        updatedAt: r.item.updatedAt,
        author: names[r.item.ownerId] ?? null,
      };
      const a = articleOf(meta, r.tab, taken);
      if (a) articles.push(a);
    }
    const content = { kind: 'articles' as const, name, articles, version: '' };
    content.version = contentVersion(content);
    return content;
  }

  async function readDocs(itemId: string, name: string): Promise<ConnectedContent> {
    const grant = await grantFor(itemId, 'knowledgebase');
    let rows: TreeRow[];
    try {
      const res = await appGet(
        'liveknowledge',
        `${itemPath('liveknowledge', itemId)}/pages`,
        grant,
        'knowledgebase',
      );
      rows = (await bodyOf<{ pages?: TreeRow[] }>(res)).pages ?? [];
    } catch (err) {
      if (err instanceof ReadFailure && err.code === 'unavailable') throw err;
      // The tree's read wants a caller: the tabs alone, one level, in the knowledgebase's order.
      const tabs = await itemTabs('liveknowledge', itemId, grant, 'knowledgebase');
      rows = tabs.map((t) => ({ tab: t.id, title: t.name, depth: 1 }));
    }
    const tree = docsTree(rows);
    const tabs = new Map<string, object>();
    await mapLimit(tree, CONNECTED_LIMITS.concurrency, async (row) => {
      try {
        tabs.set(row.tab, await tabOf('liveknowledge', itemId, row.tab, grant, 'page'));
      } catch (err) {
        if (err instanceof ReadFailure && err.code === 'unavailable') throw err;
      }
    });
    const content = {
      kind: 'docs' as const,
      name,
      pages: docsPagesOf(tree, tabs, itemId),
      version: '',
    };
    content.version = contentVersion(content);
    return content;
  }

  async function readForm(
    source: Extract<SourceRef, { kind: 'form' }>,
    name: string,
  ): Promise<ConnectedContent> {
    let res: Response;
    try {
      res = await deps.app('liveplanner', `/api/forms/${encodeURIComponent(source.code)}`, {
        signal: signal(),
      });
    } catch {
      throw unavailable('liveplanner');
    }
    if (res.status === 404)
      throw new ReadFailure(
        'not_published',
        'This form isn’t published any more. Publish it in liveplanner again.',
      );
    if (!res.ok) throw unavailable('liveplanner');
    const answer = await bodyOf<PublicFormAnswer>(res);
    const content = formOf(answer, { name, code: source.code, version: '' });
    content.version = contentVersion(content);
    return content;
  }

  async function designTabWith(designId: string, grant: string) {
    const tabs = await itemTabs('livedesign', designId, grant, 'design');
    const first = tabs[0];
    if (!first) throw new ReadFailure('gone', 'This design has nothing in it yet.');
    return { tabId: first.id, tab: await tabOf('livedesign', designId, first.id, grant, 'design') };
  }

  function pagesOfTab(tab: object): DesignPageChoice[] {
    const raw = (tab as { pages?: unknown }).pages;
    if (!Array.isArray(raw)) return [];
    return (raw as { id?: unknown; name?: unknown; kind?: unknown }[])
      .filter((p) => p && typeof p.id === 'string')
      .map((p, i) => ({
        id: p.id as string,
        name: typeof p.name === 'string' && p.name.trim() ? p.name.trim() : `Page ${i + 1}`,
        kind: typeof p.kind === 'string' ? p.kind : null,
      }));
  }

  async function readDesign(
    source: Extract<SourceRef, { kind: 'design' }>,
    name: string,
  ): Promise<ConnectedContent> {
    const grant = await grantFor(source.itemId, 'design');
    const { tabId, tab } = await designTabWith(source.itemId, grant);
    const listed = pagesOfTab(tab);
    const wanted = source.pages.length ? listed.filter((p) => source.pages.includes(p.id)) : listed;
    const pages = await mapLimit(
      wanted.slice(0, CONNECTED_LIMITS.designPages),
      CONNECTED_LIMITS.concurrency,
      async (page): Promise<ConnectedDesignPage | null> => {
        const res = await appGet(
          'livedesign',
          `${itemPath('livedesign', source.itemId)}/tabs/${encodeURIComponent(tabId)}/render.svg?page=${encodeURIComponent(page.id)}`,
          grant,
          'design',
        );
        const svg = await res.text();
        if (!svg.includes('<svg') || svg.length > CONNECTED_LIMITS.designBytes) return null;
        const size = svgSize(svg);
        return {
          id: page.id,
          name: page.name,
          src: `data:image/svg+xml;base64,${base64(svg)}`,
          width: size.width,
          height: size.height,
        };
      },
    );
    const content = {
      kind: 'design' as const,
      name,
      pages: pages.filter((p): p is ConnectedDesignPage => p !== null),
      version: '',
    };
    content.version = contentVersion(content);
    return content;
  }

  const reads: AppReads = {
    grantFor,
    appGet,
    json: bodyOf,
    tabs: itemTabs,
    tab: tabOf,
    mapLimit,
  };

  return {
    async list(kind, options = {}) {
      const app = CONNECTED_APPS[kind];
      const query: Record<string, string> = { app };
      const q = options.q?.trim();
      if (q) query.q = q.slice(0, 200);
      if (options.folder) query.folder = options.folder;
      const all = (await listItems(query)).filter((i) => i.app === app);
      // A slide deck and an infographic are livedocuments documents whose first page is one.
      const items =
        kind === 'deck'
          ? all.filter((i) => i.summary?.pageKind === 'slide')
          : kind === 'infographic'
            ? all.filter((i) => i.summary?.pageKind === 'infographic')
            : all;
      if (kind !== 'articles') {
        return items.map((i) => ({
          kind,
          app,
          itemId: i.id,
          name: i.title || 'Untitled',
          detail: detailOf(kind, i),
          updatedAt: i.updatedAt,
        }));
      }
      const articles = items.filter(isArticle);
      const rows: ListedSource[] = articles.map((i) => ({
        kind,
        app,
        itemId: i.id,
        name: i.title || 'Untitled Article',
        detail: 'livedocuments · Article',
        updatedAt: i.updatedAt,
      }));
      // The folders that hold articles, with how many: connected whole.
      const counts = new Map<string, number>();
      for (const i of articles)
        if (i.folderId) counts.set(i.folderId, (counts.get(i.folderId) ?? 0) + 1);
      if (counts.size && !options.folder) {
        const res = await index('/api/index/folders');
        const folders = res.ok
          ? ((await bodyOf<{ folders?: { id: string; name: string; updatedAt: number }[] }>(res))
              .folders ?? [])
          : [];
        for (const f of folders) {
          const n = counts.get(f.id);
          if (!n) continue;
          rows.unshift({
            kind,
            app,
            itemId: f.id,
            name: f.name,
            folder: true,
            detail: `livedocuments folder · ${n} ${n === 1 ? 'article' : 'articles'}`,
            updatedAt: f.updatedAt,
          });
        }
      }
      return rows;
    },

    async forms(planId) {
      const grant = await grantFor(planId, 'plan');
      const tabs = (await itemTabs('liveplanner', planId, grant, 'plan')).filter(
        (t) => t.kind === 'form',
      );
      return mapLimit(tabs, CONNECTED_LIMITS.concurrency, async (t) => {
        const res = await appGet(
          'liveplanner',
          `${itemPath('liveplanner', planId)}/tabs/${encodeURIComponent(t.id)}/form-link`,
          grant,
          'form',
        );
        const body = await bodyOf<{ link?: { code?: string; open?: boolean } | null }>(res);
        return {
          tabId: t.id,
          name: t.name || 'Form',
          code: body.link?.code ?? '',
          open: body.link?.open === true,
        };
      });
    },

    async formAnswers(planId, tabId) {
      const grant = await grantFor(planId, 'plan');
      const res = await appGet(
        'liveplanner',
        `${itemPath('liveplanner', planId)}/tabs/${encodeURIComponent(tabId)}/form-link`,
        grant,
        'form',
      );
      const body = await bodyOf<{ responses?: unknown; unseen?: unknown }>(res);
      const count = (v: unknown) => (typeof v === 'number' && v > 0 ? Math.floor(v) : 0);
      const responses = count(body.responses);
      return { responses, unseen: Math.min(responses, count(body.unseen)) };
    },
    async cardTargets(planId) {
      const grant = await grantFor(planId, 'plan');
      const res = await appGet(
        'liveplanner',
        `${itemPath('liveplanner', planId)}/card-targets`,
        grant,
        'plan',
      );
      const body = await bodyOf<{ types?: CardTargetChoice[] }>(res);
      return (body.types ?? []).filter(
        (t) => typeof t?.id === 'string' && Array.isArray(t.columns) && t.columns.length > 0,
      );
    },

    async designPages(designId) {
      const { tabId, tab } = await designTabWith(designId, await grantFor(designId, 'design'));
      return { tabId, pages: pagesOfTab(tab) };
    },

    designTab: async (designId) => designTabWith(designId, await grantFor(designId, 'design')),

    diagramTabs: (diagramId) => diagramTabsOf(reads, diagramId),
    async cardsOutline(planId) {
      const plan = await readPlanOutline(reads, planId);
      return cardsOutlineOf(plan, await readSheetChoices(reads, planId));
    },
    cardPictureIds: (planId) => readCardPictureIds(reads, planId),

    async pictureIds(itemId, tabId) {
      const ids = new Set<string>();
      const app: ConnectedApp = tabId ? 'liveknowledge' : 'livedocuments';
      const noun = tabId ? 'page' : 'article';
      const grant = await grantFor(itemId, tabId ? 'knowledgebase' : 'article');
      const tabIdOf = tabId ?? (await itemTabs(app, itemId, grant, noun))[0]?.id;
      if (!tabIdOf) return [];
      const tab = await tabOf(app, itemId, tabIdOf, grant, noun);
      const cover = tabId ? null : coverOf(tab, itemId);
      const coverId = cover ? /\/api\/images\/([^/?#]+)/.exec(cover.src)?.[1] : undefined;
      if (coverId) ids.add(coverId);
      const flow = articleFlowOf(tab);
      if (flow)
        for (const fig of zoneFiguresOf(tab, flow).values())
          for (const p of fig.pictures) ids.add(p.imageId);
      return [...ids];
    },

    async read(source) {
      const name = source.name ?? '';
      switch (source.kind) {
        case 'articles':
          return readArticles(source, name);
        case 'docs':
          return readDocs(source.itemId, name);
        case 'form':
          return readForm(source, name);
        case 'design':
          return readDesign(source, name);
        case 'diagram':
          return readDiagram(reads, source, name);
        case 'cards':
          return source.sheet
            ? readSheetRows(reads, { ...source, sheet: source.sheet }, name)
            : readCards(reads, source, name);
        case 'deck':
          return readDeck(reads, source, name);
        case 'infographic':
          return readInfographic(reads, source, name);
      }
    },
  };
}

function detailOf(kind: ConnectedKind, item: IndexItem): string {
  const pages = typeof item.summary?.pages === 'number' ? item.summary.pages : null;
  const count = (app: string, fallback: string) =>
    pages ? `${app} · ${pages} ${pages === 1 ? 'page' : 'pages'}` : `${app} · ${fallback}`;
  switch (kind) {
    case 'docs':
      return count('liveknowledge', 'Knowledgebase');
    case 'form':
      return 'liveplanner · Plan';
    case 'design':
      return count('livedesign', 'Design');
    case 'diagram':
      return 'livediagram · Diagram';
    case 'cards':
      return 'liveplanner · Plan';
    case 'deck':
      return pages
        ? `livedocuments · ${pages} ${pages === 1 ? 'slide' : 'slides'}`
        : 'livedocuments · Slide Deck';
    case 'infographic':
      return 'livedocuments · Infographic';
    default:
      return 'livedocuments · Article';
  }
}

export { svgSize };
