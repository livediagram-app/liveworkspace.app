// The first line of the comments view, and each tab's line of the overview (docs/specs/024-agents/blueprints/
// site-views.md "The header", VW8, VW11).
import type { Element } from '@livesites/design';
import type { ViewHeader, ViewName } from '@livesites/api-schema';
import { threadOf } from '@liveworkspace/document-views/fields';
import { jsonString, plural } from '@liveworkspace/document-views/text';

export type HeaderFacts = Omit<ViewHeader, 'view'>;

export function threadCounts(printed: readonly Element[]): ViewHeader['threads'] {
  const threads = printed.flatMap((el) => {
    const thread = threadOf(el);
    return thread === null ? [] : [thread];
  });
  return { open: threads.filter((t) => !t.resolved).length, total: threads.length };
}

export function viewHeader(view: ViewName, facts: HeaderFacts): ViewHeader {
  return { view, ...facts };
}

// Everything after the tab's name, ` · `-joined; `overview` reuses it on each tab line.
export function headerSegments(facts: HeaderFacts): string {
  const { site, elements, threads, rev } = facts;
  const segments = [
    site
      ? `${plural(site.pages, 'page', 'pages')}, ${plural(site.sections, 'section', 'sections')}`
      : 'no site yet',
  ];
  if (elements > 0) segments.push(plural(elements, 'older drawn element', 'older drawn elements'));
  if (threads.total > 0) segments.push(`threads ${threads.open} open/${threads.total}`);
  if (rev !== null) segments.push(`rev ${rev}`);
  return segments.join(' · ');
}

export function headerLine(facts: HeaderFacts): string {
  return `tab ${facts.tab.ref} ${jsonString(facts.tab.name)} · ${headerSegments(facts)}`;
}
