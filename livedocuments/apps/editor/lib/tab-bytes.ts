// A tab's saved size, as the api counts it near enough (MAX_TAB_BYTES): its content as UTF-8 JSON. Shared by the
// file imports, each refusing a result no tab may hold (docs/specs/020-import-export/office-import.md, pdf-import.md).
import type { Tab } from '@livedocuments/document';

export function tabBytes(tab: Pick<Tab, 'elements' | 'pages' | 'articles'>): number {
  const json = JSON.stringify({ elements: tab.elements, pages: tab.pages, articles: tab.articles });
  return new TextEncoder().encode(json).byteLength;
}
