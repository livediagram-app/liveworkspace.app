// The site as its Google Drive file (liveworkspace/docs/specs/005-drive/drive.md "The file", "Contracts > The apps";
// docs/specs/015-api/api.md "Internal"): the `livesites.site` envelope the CLI's pull files write, every tab with
// its per-design folder. The export runs inside the site's Durable Object, from the same tab
// read a copy makes (site-content.ts readContentTabRows), stamped with the site's last save so unchanged content
// is byte-identical. The import's file is read in the worker (readSiteFile: parsed, fresh ids, limits) and written
// inside the new site's object (importSiteFile) as a copy lands, then started as its owner's. A file written
// while livesites had slide decks still imports, its `presentation` left behind
// (docs/specs/012-collaboration/presentation-mode.md "Saved data").

import { oldSendTos, type OldSendTo } from '@livesites/design/site';
import {
  capElementActions,
  copySiteEnvelope,
  siteToEnvelopeText,
  drawnCount,
  isValidTab,
  migrateIncomingTab,
  migrateStoredTab,
  parseSiteEnvelope,
  type EnvelopeTab,
  type Tab,
  withoutSheetSources,
} from '@livesites/design';
import { APP_FILE_FORMATS } from '@liveworkspace/drive/formats';
import type { ExportResult } from '@liveworkspace/index-app';
import { capStoredName } from '@liveworkspace/api-kit/stored-name';
import { readComponents } from '../db/components';
import type { SiteEnv } from '../types';
import { hostRulesForFile, type CopiedRules } from '@liveworkspace/automations/room';
import {
  importSiteCopy,
  initSite,
  readContentTabRows,
  readSiteHead,
  type ContentTabRow,
  type SiteCopy,
} from './site-content';
import {
  copiedRulesOf,
  envelopeTabOfRow,
  exportRoomFile,
  readFileTabs,
} from '@liveworkspace/index-app/room/storage/file';

const SITE_FILE_FORMAT = APP_FILE_FORMATS.livesites;

// ---------- Export ------------------------------------------------------------------------------------------------

// One stored tab as the envelope carries it: its body as every tab read migrates it, its id and name, and its folder
// when it is in one. The row's own bookkeeping (revision, order, save time) stays behind: the order is the array's.
const envelopeTabOf = (row: ContentTabRow, keepLinks: boolean): EnvelopeTab =>
  envelopeTabOfRow<EnvelopeTab>(row, {
    migrate: (body) => migrateStoredTab(body as Omit<Tab, 'id' | 'name'>),
    // A chart linked to a liveplanner sheet travels with its last values and no link (docs/specs/009-elements/
    // pie-chart.md "Charts linked to a liveplanner sheet"): the file freezes them, and names no plan.
    // A snapshot is the item's own and goes back into it, so it keeps the link.
    ...(keepLinks
      ? {}
      : { elements: (elements) => withoutSheetSources(elements as Tab['elements']) }),
  });

// The file, or `unchanged` when the caller already holds this last save, or `not_found` for a site not started.
// `keepLinks`: a chart keeps its link to a plan, for a snapshot of this item, which never leaves it.
export function exportSiteFile(
  env: SiteEnv,
  siteId: string,
  ifVersion: number | null,
  opts: { keepLinks?: boolean } = {},
): Promise<ExportResult> {
  return exportRoomFile({
    head: () => readSiteHead(env, siteId),
    ifVersion,
    rows: () => readContentTabRows(env, siteId, null),
    tab: (row) => envelopeTabOf(row, opts.keepLinks === true),
    body: async (meta, tabs, { savedAt }) =>
      siteToEnvelopeText(
        // The site's rules ride its file (@liveworkspace/automations/room rules-file.ts): each one's body and
        // whether it was on.
        { id: siteId, name: meta.name, automations: hostRulesForFile(env) },
        tabs,
        savedAt,
        // The component library rides with the tabs (docs/specs/009-elements/components.md), so an import draws them.
        await readComponents(env),
      ),
    contentType: SITE_FILE_FORMAT.mimeType,
  });
}

// ---------- Import ------------------------------------------------------------------------------------------------

// What a new site is made of: its tabs as a copy carries them (fresh ids, links re-pointed). No placement
// grants or image owners travel: the file names images, it holds no right to serve them.
// `oldPlaces`: where a file made before January 2027 says its Contact forms sent, by section
// (docs/specs/040-publishing/enquiries.md "Forms made before this").
export type SiteFileContent = { copy: SiteCopy; oldPlaces?: [section: string, OldSendTo][] };

type SiteFileRead =
  { ok: true; content: SiteFileContent } | { ok: false; failure: 'invalid_file' | 'too_large' };

// Read a file's text as a new site's content: another kind, an unreadable envelope or a malformed tab is
// `invalid_file`; a tab past the tab cap `too_large` (docs/specs/015-api/api.md "Tab size").
// `keepIds` reads it back into the site it came from, as a snapshot's revert does (site-snapshots.ts): its tabs
// keep their ids, so links, comments and history still point at them.
export function readSiteFile(
  text: string,
  opts: { keepIds?: boolean; newTabId?: () => string } = {},
): SiteFileRead {
  const parsed = parseSiteEnvelope(text);
  if (!parsed.ok) return { ok: false, failure: 'invalid_file' };
  // A revert (`keepIds`) puts back content only: the site's rules stay as they are, so the file's are not read.
  const { tabs, components, tabIds } = opts.keepIds
    ? {
        tabs: parsed.envelope.site.tabs,
        components: parsed.envelope.site.components ?? [],
        tabIds: null,
      }
    : copySiteEnvelope(parsed.envelope, opts.newTabId);
  const automations: CopiedRules | null = copiedRulesOf(tabIds, parsed.envelope.site.automations);
  const read = readFileTabs(tabs, {
    migrate: migrateIncomingTab,
    isValid: isValidTab,
    elements: capElementActions,
    item: 'site',
    name: (name) => capStoredName(name, null, 'tab'),
    elementCount: drawnCount,
  });
  if (!read.ok) return read;
  const copied: SiteCopy['tabs'] = read.tabs;
  const olds = opts.keepIds ? [] : oldPlacesIn(text);
  return {
    ok: true,
    content: {
      ...(olds.length > 0 ? { oldPlaces: olds } : {}),
      copy: {
        opensIn: null,
        tabKind: null,
        tabs: copied,
        grants: [],
        owners: [],
        ...(components.length > 0 ? { components } : {}),
        ...(automations ? { automations } : {}),
      },
    },
  };
}

// Read from the file's own text: reading its tabs drops the setting.
function oldPlacesIn(text: string): [string, OldSendTo][] {
  if (!text.includes('"sendTo"')) return [];
  const file = JSON.parse(text) as { site?: { tabs?: ({ site?: unknown } | null)[] } };
  return (file.site?.tabs ?? []).flatMap((tab) => [...oldSendTos(tab?.site)]);
}

export type SiteFileImport = SiteFileContent & { name: string; ownerId: string };

// Inside the new site's object: its tabs and deck land as a copy's do (one transaction, refused when the site
// already holds content), then its row is started as its owner's, with its name.
export async function importSiteFile(
  env: SiteEnv,
  siteId: string,
  file: SiteFileImport,
  now = Date.now(),
): Promise<void> {
  await importSiteCopy(env, siteId, { ...file.copy, by: file.ownerId }, now);
  await initSite(env, siteId, {
    name: file.name,
    ownerId: file.ownerId,
    teamId: null,
    source: null,
    opensIn: null,
    tabKind: null,
    savedAt: now,
    createdAt: now,
  });
  // As the importer's own choice: a file can name anyone.
  for (const [section, old] of file.oldPlaces ?? [])
    env.ENQUIRIES?.noteOld(section, old, file.ownerId);
}
