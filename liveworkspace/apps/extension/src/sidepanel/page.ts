// The page beside the panel (extension.md "What it may reach": the open tab, on demand): its title and link for a
// drop, and its text when the person adds it to Ask. The browser answers only for a tab the person opened the panel on
// (activeTab) or one of our sites; anything else reads as no page.
import type { AskContext } from '../shared/ask';
import type { PageInfo } from './drop';

/** The most of a page's text Ask is sent (the route's page share, ask.ts PAGE_PASSAGES_MAX). */
export const PAGE_TEXT_MAX = 16_000;

async function activeTab(): Promise<chrome.tabs.Tab | null> {
  const [tab] = await chrome.tabs
    .query({ active: true, lastFocusedWindow: true })
    .catch(() => [] as chrome.tabs.Tab[]);
  return tab ?? null;
}

const isWebPage = (url: string | undefined): url is string =>
  Boolean(url && /^https?:\/\//.test(url));

/** The active tab's title and link, when the browser lets the panel see them. */
export async function readPageInfo(): Promise<PageInfo> {
  const tab = await activeTab();
  return tab && isWebPage(tab.url) ? { title: tab.title ?? '', url: tab.url } : null;
}

/** The active tab as Ask's context: what the person selected, else the page's text. Null when it can't be read. */
export async function readPageContext(): Promise<AskContext | null> {
  const tab = await activeTab();
  if (tab?.id === undefined || !isWebPage(tab.url)) return null;
  const read = await chrome.scripting
    .executeScript({
      target: { tabId: tab.id },
      func: (max: number) => {
        const picked = String(globalThis.getSelection?.() ?? '').trim();
        const text = picked || (document.body?.innerText ?? '');
        return {
          title: document.title,
          url: location.href,
          text: text.slice(0, max),
          selection: Boolean(picked),
        };
      },
      args: [PAGE_TEXT_MAX],
    })
    .then((results) => results[0]?.result ?? null)
    .catch(() => null);
  return read ?? { title: tab.title ?? '', url: tab.url, text: '', selection: false };
}
