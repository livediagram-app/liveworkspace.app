// The words the Explorer says about what it lists. Its lists mix every app's items, so they say "file"; each
// app's own kind (Canvas, Plan, Document, Design) names what New makes in that app.

import {
  APP_KINDS,
  FOLDER_PREVIEW_COUNT_CAP,
  type App,
  type Kind,
} from '@liveworkspace/index-client';
import { REGISTERED_APP_SITES, type Site } from '@liveworkspace/sites';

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
};

function words(one: string, many: string): Words {
  return { one, many, lowerOne: one.toLowerCase(), lowerMany: many.toLowerCase() };
}

/** The words for one app's kind ("Plan" on liveplanner). */
export function kindWords(app: App): Words {
  const w = KIND_WORDS[APP_KINDS[app]];
  return words(w.one, w.many);
}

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
export function scopeWords(app?: App): ScopeWords {
  return app && APP_KINDS[app] === 'knowledgebase' ? PAGE_SCOPE : TAB_SCOPE;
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

const HERO_WORDS: Record<Kind, HeroWords> = {
  canvas: { question: 'what are you drawing today?', lead: LEAD },
  plan: { question: 'what are you planning today?', lead: LEAD },
  document: { question: 'what are you writing today?', lead: LEAD },
  design: { question: 'what are you designing today?', lead: LEAD },
  space: { question: 'who are you meeting today?', lead: LEAD },
  knowledgebase: { question: 'what are you writing down today?', lead: LEAD },
};

// The hero in no app: no one kind's verb.
const ALL_HERO_WORDS: HeroWords = { question: 'what are you working on today?', lead: LEAD };

/** The hero's words: the app's kind in an app, every app's in no app. */
export function heroWords(app: App, inApp = true): HeroWords {
  return inApp ? HERO_WORDS[APP_KINDS[app]] : ALL_HERO_WORDS;
}

/** The greeting by the reader's hour: morning from 5 to 11, afternoon from 12 to 17, evening the rest. */
export function heroGreeting(hour: number): string {
  if (hour >= 5 && hour < 12) return 'Good morning,';
  if (hour >= 12 && hour < 18) return 'Good afternoon,';
  return 'Good evening,';
}

/** The site an app lives on, for its mark (name and accent) on a row. */
export function siteOf(app: App): Site {
  const site = REGISTERED_APP_SITES.find((s) => s.id === `${app}.app`);
  // Every app has a site (a test pins it); the fallback keeps a new app from crashing a row.
  return (
    site ?? {
      id: 'liveworkspace.app',
      name: app,
      url: '',
      pitch: '',
      accent: '#64748b',
      deep: '#334155',
      light: '#94a3b8',
    }
  );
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
