// What the tab beside the panel is (extension.md "Side panel"): one of the person's items, any other web page, or
// nothing the browser lets the panel see. Followed as the person switches tabs, follows a link or opens another
// window. The browser shows a tab's address only on our own sites (or every site once Live links has asked).
import { useEffect, useState } from 'react';
import type { AppName } from '@liveworkspace/sites';
import { parseItemLink } from '../shared/apps';

export type TabContext =
  | { kind: 'item'; app: AppName; id: string; tabId: number }
  | { kind: 'page'; title: string; url: string; host: string; tabId: number }
  | { kind: 'none' };

export function contextOf(tab: chrome.tabs.Tab | undefined | null): TabContext {
  if (!tab?.url || tab.id === undefined || !/^https?:\/\//.test(tab.url)) return { kind: 'none' };
  const link = parseItemLink(tab.url);
  if (link) return { kind: 'item', app: link.app, id: link.id, tabId: tab.id };
  return {
    kind: 'page',
    title: tab.title ?? '',
    url: tab.url,
    host: new URL(tab.url).host.replace(/^www\./, ''),
    tabId: tab.id,
  };
}

const same = (a: TabContext, b: TabContext) => JSON.stringify(a) === JSON.stringify(b);

export function useTabContext(): TabContext {
  const [context, setContext] = useState<TabContext>({ kind: 'none' });
  useEffect(() => {
    let live = true;
    const read = () =>
      void chrome.tabs
        .query({ active: true, currentWindow: true })
        .then(([tab]) => {
          if (!live) return;
          const next = contextOf(tab);
          setContext((now) => (same(now, next) ? now : next));
        })
        .catch(() => undefined);
    read();
    const onUpdated = (_id: number, change: { url?: string; title?: string; status?: string }) => {
      if (change.url || change.title || change.status === 'complete') read();
    };
    chrome.tabs.onActivated.addListener(read);
    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.windows?.onFocusChanged?.addListener(read);
    return () => {
      live = false;
      chrome.tabs.onActivated.removeListener(read);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.windows?.onFocusChanged?.removeListener(read);
    };
  }, []);
  return context;
}
