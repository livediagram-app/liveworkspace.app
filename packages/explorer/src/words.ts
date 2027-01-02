// The words the Explorer says about what it lists. Its lists mix every app's items, so they say "file"; each
// app's own kind (Canvas, Plan, Document, Design) names what New makes in that app.

import { isSharedSpace, ownSpaceName, spacesHere } from '@liveworkspace/ui/own-space';
import {
  APP_KINDS,
  FILE_APP,
  FILE_KIND,
  FOLDER_PREVIEW_COUNT_CAP,
  isApp,
  type App,
  type Item,
  type ItemApp,
  type Kind,
} from '@liveworkspace/index-client';
import { fileOf, fileWord } from '@liveworkspace/files';
import { REGISTERED_APP_SITES, type Site } from '@liveworkspace/sites';
import type { ExplorerView } from './views';

export type Words = {
  // "Plan", "Plans": a title or a button ("New Plan").
  one: string;
  many: string;
  // "plan", "plans": inside a sentence.
  lowerOne: string;
  lowerMany: string;
};

const KIND_WORDS: Record<Kind, { one: string; many: string }> = {
  canvas: { one: 'Canvas', many: 'Canvases' },
  plan: { one: 'Plan', many: 'Plans' },
  document: { one: 'Document', many: 'Documents' },
  design: { one: 'Design', many: 'Designs' },
  space: { one: 'Space', many: 'Spaces' },
  knowledgebase: { one: 'Knowledgebase', many: 'Knowledgebases' },
  site: { one: 'Site', many: 'Sites' },
  person: { one: 'Person', many: 'People' },
  file: { one: 'File', many: 'Files' },
};

/** The kind an item's app makes, or a file's own (liveworkspace/docs/specs/006-media/files.md). */
export const kindOfApp = (app: ItemApp): Kind => (isApp(app) ? APP_KINDS[app] : FILE_KIND);

function words(one: string, many: string): Words {
  return { one, many, lowerOne: one.toLowerCase(), lowerMany: many.toLowerCase() };
}

/** The words for one app's kind ("Plan" on liveplanner), or a file's. */
export function kindWords(app: ItemApp): Words {
  const w = KIND_WORDS[kindOfApp(app)];
  return words(w.one, w.many);
}

/** What an item is, in a word: its app's kind ("Canvas"), or what a file is ("PDF", "Spreadsheet"). `summary` may be
 *  missing (an Inbox row), and a file's word is then its name's. */
export function itemWord(item: MarkedItem): string {
  if (item.app !== FILE_APP) return kindWords(item.app).one;
  return fileWord(item.title, fileOf({ kind: FILE_KIND, summary: item.summary ?? {} })!.group);
}

/** What an item's mark reads: enough for its app's logo, or a file's sign. */
export type MarkedItem = { app: ItemApp; title: string; summary?: Item['summary'] };

/** What a share pass can be narrowed to: a tab, or on liveknowledge a page (a knowledgebase's tabs are its pages). */
export type ScopeWords = { many: string; lowerOne: string; lowerMany: string; all: string };

const TAB_SCOPE: ScopeWords = { many: 'Tabs', lowerOne: 'tab', lowerMany: 'tabs', all: 'All tabs' };
const PAGE_SCOPE: ScopeWords = {
  many: 'Pages',
  lowerOne: 'page',
  lowerMany: 'pages',
  all: 'All Pages',
};

/** The share dialog's words for what a pass opens, by the item's app. */
export function scopeWords(app?: ItemApp): ScopeWords {
  return app && kindOfApp(app) === 'knowledgebase' ? PAGE_SCOPE : TAB_SCOPE;
}

/** The words for the Explorer's lists, which mix every app's items ("12 files" sums them all). */
export const FILE_WORDS = words('File', 'Files');

/** Which apps' items the lists show (one-explorer.md "Which apps"): the app the Explorer is in, or every app's. */
export type AppFilter = 'app' | 'all';

/** The words a list uses: the app's kind while narrowed to it, else "file" (every app's items). */
export function listWords(app: App, filter: AppFilter): Words {
  return filter === 'app' ? kindWords(app) : FILE_WORDS;
}

// Home's hero: the question after the greeting ("Good morning, what are you planning today?") and the lead
// under it. It follows the app the Explorer is in, as the tiles and backdrop do: each app's kind has its own, and in no
// app it asks about every app's work. A host can pass its own through <Explorer heroWords>.
export type HeroWords = { question: string; lead: string };

const LEAD = 'Jump back into what you use most, or start something new.';

const HERO_WORDS: Record<Exclude<Kind, 'file'>, HeroWords> = {
  canvas: { question: 'what are you drawing today?', lead: LEAD },
  plan: { question: 'what are you planning today?', lead: LEAD },
  document: { question: 'what are you writing today?', lead: LEAD },
  design: { question: 'what are you designing today?', lead: LEAD },
  space: { question: 'who are you meeting today?', lead: LEAD },
  knowledgebase: { question: 'what are you writing down today?', lead: LEAD },
  site: { question: 'what are you building today?', lead: LEAD },
  person: { question: 'who are you catching up with today?', lead: LEAD },
};

// The hero in no app: no one kind's verb.
const ALL_HERO_WORDS: HeroWords = { question: 'what are you working on today?', lead: LEAD };

/** The hero's words: the app's kind in an app, every app's in no app. */
export function heroWords(app: App, inApp = true): HeroWords {
  return inApp ? HERO_WORDS[APP_KINDS[app] as Exclude<Kind, 'file'>] : ALL_HERO_WORDS;
}

/** The greeting by the reader's hour: morning from 5 to 11, afternoon from 12 to 17, evening the rest. */
export function heroGreeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning,';
  if (hour >= 12 && hour < 18) return 'Good afternoon,';
  return 'Good evening,';
}

// A file's: slate, since every other colour here means an app.
const FILE_SITE: Site = {
  id: 'liveworkspace.app',
  name: 'liveworkspace',
  url: '',
  pitch: '',
  accent: '#64748b',
  deep: '#334155',
  light: '#94a3b8',
};

/** The site an app lives on, for its mark (name and accent) on a row; a file's is liveworkspace's, in slate. */
export function siteOf(app: ItemApp): Site {
  const site = REGISTERED_APP_SITES.find((s) => s.id === `${app}.app`);
  // Every app has a site (a test pins it); the fallback keeps a new app from crashing a row.
  return site ?? { ...FILE_SITE, name: app };
}

/** "2 folders · 5 plans", as the panel's folder cards always read; just "Folder" until anything is known. */
export function folderCountLabel(
  subfolders: number,
  items: number | undefined,
  words: Pick<Words, 'lowerOne' | 'lowerMany'>,
): string {
  const parts = [
    subfolders ? `${subfolders} ${subfolders === 1 ? 'folder' : 'folders'}` : '',
    items === undefined
      ? ''
      : `${items >= FOLDER_PREVIEW_COUNT_CAP ? `${FOLDER_PREVIEW_COUNT_CAP}+` : items} ${
          items === 1 ? words.lowerOne : words.lowerMany
        }`,
  ].filter(Boolean);
  return parts.length ? parts.join(' · ') : 'Folder';
}

// The New menu's lines (one-explorer.md "The New menu's rows"): under each app's "New <Kind>", what it makes.
export const APP_LINES: Record<App, string> = {
  livediagram: 'Diagrams, flows and whiteboards',
  liveplanner: 'Boards, sheets and forms',
  livedocuments: 'Decks, articles and infographics',
  livedesign: 'Graphics, photos and 3D',
  livehuddle: 'Rooms for calls and huddles',
  liveknowledge: 'Pages your team can search',
  livesites: 'Websites from your work',
  livemanage: 'Catchups, notes and reviews',
};

/** Where a New menu files what it makes: a space others are in (shared with them), inside a folder, and whether the view holds
 *  folders at all (Recent, Search and Home don't: what is made there lands at My Work's top). */
export type CreatePlace = {
  shared: boolean;
  inFolder: boolean;
  folders: boolean;
  // Offline's view: what New makes is kept only in this browser.
  offline?: boolean;
};

export function createPlace(view: ExplorerView): CreatePlace {
  const shared = (space: string | null) => isSharedSpace(spacesHere(), space);
  switch (view.kind) {
    case 'team':
      return { shared: shared(view.id), inFolder: Boolean(view.folderId), folders: true };
    case 'folder':
      return { shared: shared(null), inFolder: true, folders: true };
    case 'all':
      return { shared: shared(null), inFolder: false, folders: true };
    case 'offline':
      return { shared: false, inFolder: Boolean(view.folder), folders: true, offline: true };
    default:
      return { shared: false, inFolder: false, folders: false };
  }
}

/**
 * An app with a second way to make its kind (liveworkspace/docs/specs/004-index/one-explorer.md "The New menu's rows"):
 * its New menu offers that as a row of its own under the first, and the host is handed the variant. livehuddle's
 * Start a Meeting (livehuddle/docs/specs/012-collaboration/meetings.md), its first row then named Create a Space.
 */
export type CreateVariant = { id: string; name: string; line: string };
export const APP_CREATE_VARIANTS: Partial<Record<App, readonly CreateVariant[]>> = {
  livehuddle: [
    { id: 'meeting', name: 'Start a Meeting', line: 'A video call grid, no Space to build' },
  ],
};
const FIRST_ROW_NAMES: Partial<Record<App, string>> = { livehuddle: 'Create a Space' };

/** An app's New row's name: "New <Kind>", or the first of an app's two ways ("Create a Space"). */
export function newItemName(app: App): string {
  return FIRST_ROW_NAMES[app] ?? `New ${kindWords(app).one}`;
}

/** An app's New row's line. Its app's own where it is one of every app's (six rows saying the same would no longer
 *  tell them apart); else, where the place says more than the app, the place: one others are in, or the person's own space where folders
 *  don't apply. */
export function newItemLine(app: App, place: CreatePlace, everyApp: boolean): string {
  if (everyApp) return APP_LINES[app];
  if (place.offline) return 'Kept Offline, in this browser';
  if (place.shared) return 'Shared with everyone in the space';
  if (!place.folders) return `Saved to ${ownSpaceName()}`;
  return APP_LINES[app];
}

/** New Folder's (or New Subfolder's) line: where the folder goes. */
export function newFolderLine(place: CreatePlace): string {
  if (place.inFolder) return 'Inside this folder';
  if (place.shared) return 'A folder everyone in the space sees';
  return 'Keep files together';
}
