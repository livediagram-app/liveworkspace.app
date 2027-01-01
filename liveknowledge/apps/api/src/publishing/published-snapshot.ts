// Writing and refreshing the published snapshot (docs/specs/030-knowledgebase/blueprints/publishing.md P4, P5, P10 to
// P14, P17 and P19), inside the knowledgebase's Durable Object. The public site reads only the `published_*` tables,
// so everything that may go public passes through here, and is built only from the saved writing: never a draft, a
// comment, a margin note, Page Health or an id.
//
// The refresh is lazy: a save marks its page (published-schema.ts triggers), and the next public read rewrites the
// pages marked, in one batch. A page links to another by the other's address, so each row keeps the paths it linked
// to (`links`); a page whose linked page moved, left or came back is drawn again even though its own writing did not
// change.
import {
  addressFrom,
  CATALOGUE_ICON_PREFIX,
  publishableScope,
  publishedWriting,
  RESERVED_PAGE_ADDRESSES,
  UNTITLED_PAGE,
  uniqueAddress,
  withoutEmptyPages,
  type PublishScope,
  type ScopePage,
} from '@liveknowledge/knowledge';
import {
  DEFAULT_KNOWLEDGE_STYLE,
  ensureMapGeometry,
  pageTitleIn,
  parseTabIcon,
  savedArticlesOf,
  withPageLinkTitles,
  type KnowledgeStyle,
  type Tab,
} from '@liveknowledge/document';
import { getTab } from '../db/tabs';
import { readDocumentMeta, readDocumentOutline } from '../document-room/document-content';
import { knowledgeDb } from '../knowledge/knowledge-db';
import { pageFlowOf } from '../knowledge/page-read';
import { getParticipants } from '../person/profiles';
import type { DocumentEnv, TabSummaryDTO } from '../types';
import {
  pageFigures,
  pageObjectsOf,
  publishedMediaPath,
  servablePictures,
  type PageFigures,
} from './published-media';
import { askEmbedScopes, embeddedItems, embedLinkHost } from './published-embeds';
import { drawEmbedPictures, noEmbedPictures, type EmbedPictures } from './embed-pictures';
import { recheckEmbeds } from './embed-freshness';

/** The outline's tabs as the scope reads them: no writing. */
export const scopePagesOf = (outline: { tabs: readonly TabSummaryDTO[] }): ScopePage[] =>
  outline.tabs.map((t) => ({
    id: t.id,
    name: t.name,
    parent: t.parent,
    knowledge: t.knowledge,
    connection: t.connection,
  }));

/** How many bodies a refresh reads at once. */
const PUBLISH_RENDER_BATCH = 50;

/** The site's settings as stored. */
export type PublishedSiteRow = {
  address: string;
  root: string | null;
  noindex: boolean;
  showWriters: boolean;
  publishedBy: string;
  publishedAt: number;
  stale: boolean;
  /** Holds a counted place of the owner's Public Knowledgebases (true), holds none (false), or was never counted
   *  (null). Read only with Pro on (published-gauge.ts). */
  counted: boolean | null;
  /** When its embeds' files were last asked whether they changed (embed-freshness.ts, P43). */
  embedsCheckedAt: number;
};

type PublishSettings = Pick<PublishedSiteRow, 'address' | 'root' | 'noindex' | 'showWriters'>;

type SiteDbRow = {
  address: string;
  root: string | null;
  noindex: number;
  show_writers: number;
  published_by: string;
  published_at: number;
  stale: number;
  counted: number | null;
  embeds_checked_at: number | null;
};

/** The site's row, or null while nothing is published. */
export async function readSite(env: DocumentEnv): Promise<PublishedSiteRow | null> {
  const row = await knowledgeDb(env)
    .prepare(
      `SELECT address, root, noindex, show_writers, published_by, published_at, stale, counted, embeds_checked_at
         FROM published_site WHERE id = 1`,
    )
    .first<SiteDbRow>();
  if (!row) return null;
  return {
    address: row.address,
    root: row.root,
    noindex: row.noindex === 1,
    showWriters: row.show_writers === 1,
    publishedBy: row.published_by,
    publishedAt: row.published_at,
    stale: row.stale === 1,
    counted: row.counted === null ? null : Number(row.counted) === 1,
    embedsCheckedAt: Number(row.embeds_checked_at ?? 0),
  };
}

const markStatement = (db: D1Database, counted: boolean | null) =>
  db
    .prepare('UPDATE published_site SET counted = ? WHERE id = 1')
    .bind(counted === null ? null : counted ? 1 : 0);

/** The site's counted mark set (published-gauge.ts). Nothing while nothing is published. */
export async function setSiteCounted(env: DocumentEnv, counted: boolean | null): Promise<void> {
  await markStatement(knowledgeDb(env), counted).run();
}

/** The site addresses this knowledgebase holds at the registry, the current one included. */
export async function heldSiteAddresses(env: DocumentEnv): Promise<string[]> {
  const { results } = await knowledgeDb(env)
    .prepare('SELECT address FROM published_site_addresses ORDER BY held_at, address')
    .all<{ address: string }>();
  return results.map((r) => r.address);
}

/** The paths of the site as it stands (its front page, every page, its sitemap and search), for the edge purge. */
export async function publishedPaths(env: DocumentEnv): Promise<string[]> {
  const db = knowledgeDb(env);
  const [addresses, pages, media, embedPictures] = await Promise.all([
    heldSiteAddresses(env),
    db.prepare('SELECT address FROM published_pages').all<{ address: string }>(),
    db.prepare('SELECT DISTINCT image FROM published_media').all<{ image: string }>(),
    db.prepare('SELECT DISTINCT image FROM published_embed_pictures').all<{ image: string }>(),
  ]);
  const out: string[] = [];
  for (const site of addresses) {
    out.push(`/kb/${site}`, `/kb/${site}/sitemap.xml`);
    for (const p of pages.results) out.push(`/kb/${site}/${p.address}`);
    for (const m of [...media.results, ...embedPictures.results])
      out.push(publishedMediaPath(site, m.image));
  }
  return out;
}

/** Publish, or change what is published: the site's row, the address it now holds, every page drawn again.
 *  `counted`, when given, sets the site's counted mark in the same batch (published-gauge.ts); left out, it stays. */
export async function writeSite(
  env: DocumentEnv,
  documentId: string,
  settings: PublishSettings,
  by: string,
  now: number,
  counted?: boolean | null,
): Promise<void> {
  const db = knowledgeDb(env);
  const mark = counted === undefined ? [] : [markStatement(db, counted)];
  await db.batch([
    db
      .prepare(
        `INSERT INTO published_site (id, address, root, noindex, show_writers, published_by, published_at, stale,
                                     embeds_checked_at)
         VALUES (1, ?1, ?2, ?3, ?4, ?5, ?6, 1, ?6)
         ON CONFLICT (id) DO UPDATE SET address = excluded.address, root = excluded.root,
           noindex = excluded.noindex, show_writers = excluded.show_writers, published_by = excluded.published_by,
           published_at = excluded.published_at, stale = 1, embeds_checked_at = excluded.embeds_checked_at`,
      )
      .bind(
        settings.address,
        settings.root,
        settings.noindex ? 1 : 0,
        settings.showWriters ? 1 : 0,
        by,
        now,
      ),
    ...mark,
    db
      .prepare('INSERT OR IGNORE INTO published_site_addresses (address, held_at) VALUES (?, ?)')
      .bind(settings.address, now),
    // Every page drawn again: what shows of a page (its writers) may have changed with the settings. Its embeds are
    // drawn as they stand now, so their next check waits its time (embed-freshness.ts).
    db
      .prepare(
        'INSERT OR IGNORE INTO published_dirty (tab) SELECT tab_id FROM document_tabs WHERE document_id = ?',
      )
      .bind(documentId),
    db.prepare('DELETE FROM published_empty'),
  ]);
  await refreshPublished(env, documentId);
}

/** Unpublish: every published row goes, in one batch. */
export async function dropSite(env: DocumentEnv): Promise<void> {
  const db = knowledgeDb(env);
  await db.batch(
    [
      'published_site',
      'published_pages',
      'published_addresses',
      'published_site_addresses',
      'published_dirty',
      'published_empty',
      'published_fts',
      'published_media',
      'published_embeds',
      'published_embed_pictures',
    ].map((table) => db.prepare(`DELETE FROM ${table}`)),
  );
}

type PageRow = { tab: string; address: string; links: string; title: string };

// The paths a page's writing linked to when it was drawn, by the linked page's tab: null where it was not a link.
type Links = Record<string, string | null>;

const parseLinks = (json: string): Links => {
  try {
    const v: unknown = JSON.parse(json);
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Links) : {};
  } catch {
    return {};
  }
};

type Drawn = {
  tab: string;
  html: string;
  text: string;
  description: string;
  title: string;
  icon: string | null;
  links: Links;
  savedAt: number;
  editors: string[];
  cover: string;
  media: ReadonlySet<string>;
  /** Its embeds' kept pictures (id to SVG) and each embedded file's recorded version (P43). */
  embedPictures: ReadonlyMap<string, string>;
  embeds: ReadonlyMap<string, number>;
};

// A page as the site draws it, from its saved writing, with its figures and cover (published-media.ts).
function draw(
  tab: Tab,
  hrefOf: (tabId: string) => string | null,
  savedAt: number,
  figures: PageFigures,
  embeds: ReadonlyMap<string, number>,
  titleOf: (tabId: string) => string | undefined,
): Drawn {
  const flow = pageFlowOf(tab);
  // A link to a published page shows its current title, as the editor does (links-and-embeds.md "Page links"): its
  // stored words are the title when the link was made. A link to a page the site does not publish keeps its words,
  // so the site never names a private page (a pending one's title).
  const saved = flow ? (savedArticlesOf(tab)[flow]?.blocks ?? []) : [];
  const shown = (tabId: string) => (hrefOf(tabId) === null ? undefined : titleOf(tabId));
  const blocks = withPageLinkTitles({ blocks: saved }, shown, 'keep').blocks;
  const links: Links = {};
  const writing = publishedWriting(
    blocks,
    (tabId) => {
      const to = hrefOf(tabId);
      links[tabId] = to;
      return to;
    },
    figures.figure,
  );
  const icon = parseTabIcon((tab as { icon?: unknown }).icon);
  return {
    tab: tab.id,
    html: writing.html,
    text: writing.text,
    description: writing.description,
    title: tab.name.trim() || UNTITLED_PAGE,
    // The emoji itself, or `i:<id>` for a catalogue icon, which the public site draws as inline SVG (blueprint P39).
    icon: icon ? ('emoji' in icon ? icon.emoji : `${CATALOGUE_ICON_PREFIX}${icon.iconId}`) : null,
    links,
    savedAt,
    editors: [],
    cover: figures.cover,
    media: figures.media,
    embedPictures: figures.embedPictures,
    embeds,
  };
}

// `base-2`, `base-3`: an address uniqueAddress made from `base`.
const isNumbered = (address: string, base: string): boolean => {
  if (!address.startsWith(`${base}-`)) return false;
  const n = address.slice(base.length + 1);
  return n.length > 0 && [...n].every((c) => c >= '0' && c <= '9');
};

/** The addresses the scope's pages take: each keeps its own while its title makes the same one; a page new to the
 *  site, or renamed, takes the first free one. Every address another page ever held stays that page's. */
function assignAddresses(
  scope: PublishScope,
  current: ReadonlyMap<string, string>,
  history: readonly { address: string; tab: string }[],
): Map<string, string> {
  const heldBy = new Map(history.map((h) => [h.address, h.tab]));
  const out = new Map<string, string>();
  const taken = new Set<string>(RESERVED_PAGE_ADDRESSES);
  for (const [address] of heldBy) taken.add(address);
  for (const page of scope.pages) {
    const base = addressFrom(page.name || UNTITLED_PAGE);
    const own = current.get(page.id);
    // A numbered address is kept only while another page holds the plain one: digits that were the title's own
    // ("Setup 2024" renamed "Setup") are no number uniqueAddress added.
    const plainHeld = heldBy.has(base)
      ? heldBy.get(base) !== page.id
      : RESERVED_PAGE_ADDRESSES.has(base);
    const keeps = own !== undefined && (own === base || (isNumbered(own, base) && plainHeld));
    if (keeps) {
      out.set(page.id, own);
      continue;
    }
    // An address this page held before (a title changed back) is its own again.
    const mine = heldBy.get(base) === page.id && !RESERVED_PAGE_ADDRESSES.has(base);
    const address = mine ? base : uniqueAddress(base, taken);
    taken.add(address);
    out.set(page.id, address);
  }
  return out;
}

// What a refresh is drawn from: the tabs as linked and saved, the name and style, and the site's settings. A refresh
// waits on the network (an embed's picture, a writer's name), and a save, a page put in the Trash or a publish of
// another section can land meanwhile, its mark lost among those the refresh is about to clear. Compared at the end.
type Basis = { site: string; pages: string };
async function basisOf(env: DocumentEnv, documentId: string): Promise<Basis> {
  const [site, tabs, head] = await knowledgeDb(env).batch([
    knowledgeDb(env).prepare(
      'SELECT address, root, noindex, show_writers, published_at FROM published_site',
    ),
    knowledgeDb(env)
      .prepare(
        `SELECT t.id, t.name, t.rev, t.updated_at, l.order_index
           FROM document_tabs l JOIN tabs t ON t.id = l.tab_id WHERE l.document_id = ? ORDER BY t.id`,
      )
      .bind(documentId),
    knowledgeDb(env)
      .prepare('SELECT name, knowledge_style FROM document WHERE id = ?')
      .bind(documentId),
  ]);
  return {
    site: JSON.stringify(site!.results),
    pages: JSON.stringify([tabs!.results, head!.results]),
  };
}

/** Bring the snapshot up to the knowledgebase as it stands. Reads nothing more when nothing is marked. */
export async function refreshPublished(
  env: DocumentEnv,
  documentId: string,
  now = Date.now(),
): Promise<void> {
  const site = await readSite(env);
  if (!site) return;
  const db = knowledgeDb(env);
  // An embedded file changed, or its picture can now be drawn: its pages are marked before the marks are read (P43).
  await recheckEmbeds(env, documentId, site.embedsCheckedAt, now);
  const dirty = new Set(
    (await db.prepare('SELECT tab FROM published_dirty').all<{ tab: string }>()).results.map(
      (r) => r.tab,
    ),
  );
  if (!site.stale && dirty.size === 0) return;
  const basis = await basisOf(env, documentId);

  const [outline, meta] = await Promise.all([
    readDocumentOutline(env, documentId),
    readDocumentMeta(env, documentId),
  ]);
  const look: DrawLook = {
    site: site.address,
    style: meta?.knowledgeStyle ?? DEFAULT_KNOWLEDGE_STYLE,
    host: embedLinkHost(env),
    pictures: noEmbedPictures(),
    titleOf: pageTitleIn(outline.tabs.filter((t) => !t.connection)),
  };
  const tabs = scopePagesOf(outline);
  const scope = publishableScope(tabs, site.root) ?? { pages: [], leftOut: [] };
  const [rowsRes, historyRes, emptyRes] = await db.batch([
    db.prepare('SELECT tab, address, links, title FROM published_pages'),
    db.prepare('SELECT address, tab FROM published_addresses'),
    db.prepare('SELECT tab FROM published_empty'),
  ]);
  const rows = new Map((rowsRes!.results as PageRow[]).map((r) => [r.tab, r]));
  const history = historyRes!.results as { address: string; tab: string }[];
  const knownEmpty = new Set(
    (emptyRes!.results as { tab: string }[]).map((r) => r.tab).filter((t) => !dirty.has(t)),
  );
  const addresses = assignAddresses(
    scope,
    new Map([...rows.values()].map((r) => [r.tab, r.address])),
    history,
  );
  const front = scope.pages.find((p) => !knownEmpty.has(p.id))?.id;
  const pathIn = (empty: ReadonlySet<string>, first: string | undefined) => (tabId: string) => {
    const address = addresses.get(tabId);
    if (address === undefined || empty.has(tabId)) return null;
    return tabId === first ? `/kb/${site.address}` : `/kb/${site.address}/${address}`;
  };

  // Draw what is marked or new, in batches of bodies.
  const drawn = new Map<string, Drawn>();
  // Pages whose embeds could not be cleared (P42): drawn with none shown, and drawn again at the next read.
  const retry = new Set<string>();
  const firstPass = pathIn(knownEmpty, front);
  const due = scope.pages
    .map((p) => p.id)
    .filter((id) => dirty.has(id) || (!rows.has(id) && !knownEmpty.has(id)));
  await drawPages(env, documentId, due, firstPass, look, drawn, retry);

  // The pages found empty leave the site, and their subpages move up.
  const empty = new Set(knownEmpty);
  for (const d of drawn.values()) {
    if (d.text) empty.delete(d.tab);
    else empty.add(d.tab);
  }
  const final = withoutEmptyPages(scope, empty);
  const finalFront = final.pages[0]?.id;
  const finalPath = pathIn(empty, finalFront);
  // Renamed since the snapshot: a link shows its page's title, which can change where the address does not (the front
  // page is read at the site's own, and "FAQ" and "Faq" make one address).
  const renamed = new Set(
    [...drawn.values()]
      .filter((d) => (rows.get(d.tab)?.title ?? d.title) !== d.title)
      .map((d) => d.tab),
  );
  // A page whose links now point elsewhere (a linked page moved, left, came back, or became the front page), or name a
  // page renamed, is drawn again.
  const relink = final.pages
    .map((p) => p.id)
    .filter((id) => {
      const own = drawn.get(id);
      const links = own?.links ?? parseLinks(rows.get(id)?.links ?? '{}');
      return Object.entries(links).some(
        ([tab, to]) => finalPath(tab) !== to || (!own && to !== null && renamed.has(tab)),
      );
    });
  await drawPages(env, documentId, relink, finalPath, look, drawn, retry);

  if (site.showWriters) await nameWriters(env, [...drawn.values()]);

  const after = await basisOf(env, documentId);
  // Unpublished, or published anew with other settings, meanwhile: that write drew its own, and this one is dropped.
  if (after.site !== basis.site) return;
  const keep = new Set(final.pages.map((p) => p.id));
  const statements: D1PreparedStatement[] = [];
  for (const tab of rows.keys())
    if (!keep.has(tab))
      statements.push(
        db.prepare('DELETE FROM published_pages WHERE tab = ?').bind(tab),
        db.prepare('DELETE FROM published_fts WHERE tab = ?').bind(tab),
        db.prepare('DELETE FROM published_media WHERE tab = ?').bind(tab),
        db.prepare('DELETE FROM published_embeds WHERE tab = ?').bind(tab),
        db.prepare('DELETE FROM published_embed_pictures WHERE tab = ?').bind(tab),
      );
  final.pages.forEach((page, position) => {
    const address = addresses.get(page.id)!;
    statements.push(
      db
        .prepare('INSERT OR IGNORE INTO published_addresses (address, tab) VALUES (?, ?)')
        .bind(address, page.id),
    );
    const d = drawn.get(page.id);
    if (!d) {
      statements.push(
        db
          .prepare('UPDATE published_pages SET address = ?, parent = ?, position = ? WHERE tab = ?')
          .bind(address, page.parent, position, page.id),
      );
      return;
    }
    statements.push(
      db
        .prepare(
          `INSERT INTO published_pages (tab, address, parent, position, title, icon, description, html, text, writers,
                                        saved_at, links, cover)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
           ON CONFLICT (tab) DO UPDATE SET address = excluded.address, parent = excluded.parent,
             position = excluded.position, title = excluded.title, icon = excluded.icon,
             description = excluded.description, html = excluded.html, text = excluded.text,
             writers = excluded.writers, saved_at = excluded.saved_at, links = excluded.links,
             cover = excluded.cover`,
        )
        .bind(
          page.id,
          address,
          page.parent,
          position,
          d.title,
          d.icon,
          d.description,
          d.html,
          d.text,
          JSON.stringify(d.editors),
          d.savedAt,
          JSON.stringify(d.links),
          d.cover,
        ),
      db.prepare('DELETE FROM published_fts WHERE tab = ?').bind(page.id),
      db
        .prepare('INSERT INTO published_fts (tab, title, text) VALUES (?, ?, ?)')
        .bind(page.id, d.title, d.text),
      // The pictures this drawing places, and no others (P32).
      db.prepare('DELETE FROM published_media WHERE tab = ?').bind(page.id),
      ...[...d.media].map((image) =>
        db
          .prepare('INSERT OR IGNORE INTO published_media (image, tab) VALUES (?, ?)')
          .bind(image, page.id),
      ),
      // Its embeds' kept pictures and the version each file was drawn at, and no others (P43).
      db.prepare('DELETE FROM published_embed_pictures WHERE tab = ?').bind(page.id),
      ...[...d.embedPictures].map(([image, svg]) =>
        db
          .prepare(
            'INSERT OR IGNORE INTO published_embed_pictures (image, tab, svg) VALUES (?, ?, ?)',
          )
          .bind(image, page.id, svg),
      ),
      db.prepare('DELETE FROM published_embeds WHERE tab = ?').bind(page.id),
      ...[...d.embeds].map(([item, version]) =>
        db
          .prepare('INSERT OR IGNORE INTO published_embeds (tab, item, version) VALUES (?, ?, ?)')
          .bind(page.id, item, version),
      ),
    );
  });
  statements.push(db.prepare('DELETE FROM published_empty'));
  for (const tab of empty)
    statements.push(db.prepare('INSERT OR IGNORE INTO published_empty (tab) VALUES (?)').bind(tab));
  // A page changed meanwhile: every mark stays, and the next read draws them again. So is each page drawn here marked:
  // a later refresh may have drawn it as it now stands and cleared its mark, and this older drawing lands over it.
  const settled = after.pages === basis.pages;
  if (settled)
    for (const tab of dirty)
      statements.push(db.prepare('DELETE FROM published_dirty WHERE tab = ?').bind(tab));
  for (const tab of settled ? retry : drawn.keys())
    if (keep.has(tab))
      statements.push(
        db.prepare('INSERT OR IGNORE INTO published_dirty (tab) VALUES (?)').bind(tab),
      );
  statements.push(db.prepare(`UPDATE published_site SET stale = ${settled ? 0 : 1}`));
  await db.batch(statements);
  console.info('[publishing] refresh', {
    documentId,
    rendered: drawn.size,
    removed: [...rows.keys()].filter((t) => !keep.has(t)).length,
  });
}

// The site's address and the knowledgebase's style, which a page's figures and cover are drawn in, the host an
// embed's Open link is built for (P42), and the embeds' pictures drawn so far in this refresh (P43).
type DrawLook = {
  site: string;
  style: KnowledgeStyle;
  host: string;
  pictures: EmbedPictures;
  /** Each page's current title, which its links show. */
  titleOf: (tabId: string) => string | undefined;
};

const TEXT_CHECK_BATCH = 4;

/** Whether any of `ids` holds saved writing the site would draw (P4: a scope whose pages are all empty publishes
 *  nothing). Read in order a few at a time, stopping at the first batch with one, so a usual publish reads a few. */
export async function anyPageWithText(
  env: DocumentEnv,
  documentId: string,
  ids: readonly string[],
): Promise<boolean> {
  for (let i = 0; i < ids.length; i += TEXT_CHECK_BATCH) {
    const tabs = await Promise.all(
      ids.slice(i, i + TEXT_CHECK_BATCH).map((id) => getTab(env, documentId, id)),
    );
    for (const tab of tabs) {
      if (!tab) continue;
      const flow = pageFlowOf(tab);
      const blocks = flow ? (savedArticlesOf(tab)[flow]?.blocks ?? []) : [];
      if (publishedWriting(blocks, () => null).text) return true;
    }
  }
  return false;
}

// Read and draw `ids`, PUBLISH_RENDER_BATCH bodies at a time, into `drawn`. A page gone since the outline is skipped.
// Each batch asks once which of its pictures the knowledgebase may serve (P32) and which of its embeds' files may
// show their pictures (P42), then draws those files' pictures (P43); a page holding an embed when the index could not
// be asked, or one whose file's picture could not be drawn, goes into `retry`.
async function drawPages(
  env: DocumentEnv,
  documentId: string,
  ids: readonly string[],
  hrefOf: (tabId: string) => string | null,
  look: DrawLook,
  drawn: Map<string, Drawn>,
  retry: Set<string>,
): Promise<void> {
  for (let i = 0; i < ids.length; i += PUBLISH_RENDER_BATCH) {
    const batch = ids.slice(i, i + PUBLISH_RENDER_BATCH);
    const [tabs, saved] = await Promise.all([
      Promise.all(batch.map((id) => getTab(env, documentId, id))),
      savedTimes(env, batch),
    ]);
    const pages = tabs.flatMap((tab) =>
      tab ? [{ ...pageObjectsOf(tab), updatedAt: tab.updatedAt }] : [],
    );
    const embedsOf = (p: (typeof pages)[number]) =>
      embeddedItems([...p.zones.values()].map((zone) => zone.members));
    const [servable, scopes] = await Promise.all([
      servablePictures(env, documentId, pages),
      askEmbedScopes(
        env,
        documentId,
        embeddedItems(pages.flatMap((p) => [...p.zones.values()].map((z) => z.members))),
      ),
      // A map's land, loaded only when a figure holds one.
      ...pages.flatMap((p) => [...p.zones.values()].map((zone) => ensureMapGeometry(zone.members))),
    ]);
    await drawEmbedPictures(env, documentId, scopes.shown, look.pictures);
    const figureLook = {
      ...look,
      embeds: { shown: scopes.shown, host: look.host, pictures: look.pictures.pictures },
    };
    for (const objects of pages) {
      const { tab } = objects;
      const items = embedsOf(objects);
      if (scopes.failed && items.length > 0) retry.add(tab.id);
      if (items.some((id) => look.pictures.failed.has(id))) retry.add(tab.id);
      // Each file's version as drawn: the one its picture was drawn at, or -1 for a file not cleared (P43).
      const embeds = new Map(
        items.map((id) => [id, scopes.shown.has(id) ? (look.pictures.versions.get(id) ?? 0) : -1]),
      );
      drawn.set(
        tab.id,
        draw(
          tab,
          hrefOf,
          saved.get(tab.id) ?? objects.updatedAt,
          pageFigures(objects, figureLook, servable),
          scopes.failed ? new Map() : embeds,
          look.titleOf,
        ),
      );
    }
  }
}

// When each page's saved writing last changed (a person's or an agent's save, page_authors), not a draft's autosave.
async function savedTimes(env: DocumentEnv, tabs: readonly string[]): Promise<Map<string, number>> {
  const { results } = await knowledgeDb(env)
    .prepare(
      `SELECT tab, updated_at AS at FROM page_authors WHERE tab IN (SELECT value FROM json_each(?))`,
    )
    .bind(JSON.stringify(tabs))
    .all<{ tab: string; at: number }>();
  return new Map(results.map((r) => [r.tab, r.at]));
}

// The names of the people who wrote each drawn page (P14): people only, the first first; never an agent, an id or an
// email. A name that cannot be read is left out.
async function nameWriters(env: DocumentEnv, pages: Drawn[]): Promise<void> {
  if (pages.length === 0) return;
  const { results } = await knowledgeDb(env)
    .prepare(
      // A guest who made the page is read by their id, as they always were: their row holds a name once they save. One
      // who only saved it is not named to the public.
      `SELECT e.tab, CASE WHEN e.who = a.created_by THEN e.who ELSE e.by END AS by
         FROM page_editors e LEFT JOIN page_authors a ON a.tab = e.tab
        WHERE e.kind = 'human' AND e.tab IN (SELECT value FROM json_each(?))
        ORDER BY e.first_at, e.who`,
    )
    .bind(JSON.stringify(pages.map((p) => p.tab)))
    .all<{ tab: string; by: string }>();
  const rows = results;
  const people = await getParticipants(env, [...new Set(rows.map((r) => r.by))]);
  const byTab = new Map(pages.map((p) => [p.tab, p]));
  for (const row of rows) {
    const name = people.get(row.by)?.name?.trim();
    const page = byTab.get(row.tab)!;
    if (name && !page.editors.includes(name)) page.editors.push(name);
  }
}
