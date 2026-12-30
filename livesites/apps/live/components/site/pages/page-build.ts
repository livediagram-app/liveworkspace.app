'use client';
// Add Page's Build with AI (docs/specs/030-site/site-ai.md "Build with AI's page"): the page is added and opened at
// once, then this asks AI for its sections from the page's title and the rest of the site (pageBrief) and lands them
// in one commit, so one undo step. A build is kept here, by page, outside any component, so it carries on when the
// popover closes or the person moves to another page; the page's empty slot on the canvas shows it (PageBuildCard).
// Cancel stops the request; a failure keeps its words for the card, with Try Again.
import { useSyncExternalStore } from 'react';
import { insertSection, updatePage, type Site } from '@livesites/design/site';
import { buildSection } from '@livesites/templates/site';
import {
  pageBrief,
  pageSections,
  parseDescribedPage,
  siteHasTeam,
} from '@livesites/templates/site/describe';
import type { DescribeSend } from '../library/describe-client';

export type PageBuild = {
  pageId: string;
  title: string;
  status: 'building' | 'failed';
  /** Why it failed, in the api's own words (the daily limit, an account needed, AI not reached). */
  message?: string;
};

/** What a build needs from the editor: the sender, the site as it was when the page was added, and its commit. */
export type PageBuildDeps = {
  send: DescribeSend;
  site: Site;
  commit: (fn: (site: Site) => Site) => void;
};

export const BUILD_UNREADABLE = 'The answer could not be made into a page. Try again.';
export const BUILD_FAILED = 'AI could not be reached. Check your connection and try again.';

type Entry = PageBuild & { deps: PageBuildDeps; abort: AbortController };

let builds = new Map<string, Entry>();
const listeners = new Set<() => void>();
const emit = () => {
  builds = new Map(builds);
  for (const l of listeners) l();
};

/** The sections a reply builds onto the page, after any it holds already, in one change; the page's search
 *  description too when it has none. The site unchanged when the page has gone. */
export function withBuiltPage(site: Site, pageId: string, reply: string, brief: string): Site {
  const page = site.pages.find((p) => p.id === pageId);
  const read = parseDescribedPage(reply, { team: siteHasTeam(site) });
  if (!page || !read) return site;
  let next = site;
  for (const s of pageSections(read, site, brief))
    next = insertSection(next, pageId, buildSection(s.variant, s.content, { sample: false }));
  if (next === site) return site;
  return read.description && !page.seo?.description
    ? updatePage(next, pageId, { seo: { ...page.seo, description: read.description } })
    : next;
}

async function run(entry: Entry): Promise<void> {
  const { pageId, title, deps, abort } = entry;
  const brief = pageBrief(deps.site, title, pageId);
  let failure: string | null = null;
  try {
    const reply = await deps.send(brief, abort.signal);
    if (abort.signal.aborted) return;
    const read = parseDescribedPage(reply, { team: siteHasTeam(deps.site) });
    if (!read || !pageSections(read, deps.site, brief).length) failure = BUILD_UNREADABLE;
    // On the site as it is now: a section added meanwhile stays, and a page deleted meanwhile is left alone.
    else deps.commit((s) => withBuiltPage(s, pageId, reply, brief));
  } catch (e) {
    if (abort.signal.aborted) return;
    failure = e instanceof Error && e.message ? e.message : BUILD_FAILED;
  }
  if (builds.get(pageId) !== entry) return;
  if (failure) builds.set(pageId, { ...entry, status: 'failed', message: failure });
  else builds.delete(pageId);
  emit();
}

/** Starts building `pageId`'s sections (a build already running for it is stopped first). */
export function startPageBuild(pageId: string, title: string, deps: PageBuildDeps): void {
  builds.get(pageId)?.abort.abort();
  const entry: Entry = { pageId, title, status: 'building', deps, abort: new AbortController() };
  builds.set(pageId, entry);
  emit();
  void run(entry);
}

/** Tries a failed build again, with what it was started with. */
export function retryPageBuild(pageId: string): void {
  const was = builds.get(pageId);
  if (was) startPageBuild(pageId, was.title, was.deps);
}

/** Stops a build (Cancel), or drops a failed one's message (Dismiss): the page stays as it is. */
export function stopPageBuild(pageId: string): void {
  const was = builds.get(pageId);
  if (!was) return;
  was.abort.abort();
  builds.delete(pageId);
  emit();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** The build of `pageId`, or null. */
export function usePageBuild(pageId: string | null | undefined): PageBuild | null {
  const map = useSyncExternalStore(
    subscribe,
    () => builds,
    () => builds,
  );
  const b = pageId ? map.get(pageId) : undefined;
  if (!b) return null;
  return {
    pageId: b.pageId,
    title: b.title,
    status: b.status,
    ...(b.message ? { message: b.message } : {}),
  };
}

const BUILD_KEY = 'livesites:build-with-ai';

/** Build with AI's last choice in this browser: off until it is turned on. */
export function readBuildWithAi(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(BUILD_KEY) === 'on';
  } catch {
    return false;
  }
}

export function writeBuildWithAi(on: boolean): void {
  try {
    if (on) localStorage.setItem(BUILD_KEY, 'on');
    else localStorage.removeItem(BUILD_KEY);
  } catch {
    // A browser that keeps nothing: the switch starts off next time.
  }
}
