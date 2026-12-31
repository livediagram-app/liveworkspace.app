import type { ReactNode } from 'react';
import { BreadcrumbBar, type BreadcrumbItem } from '@liveworkspace/ui';
import { SITE_ORIGIN } from '@/lib/blog';

// Every blog page's breadcrumb (liveworkspace/docs/specs/010-site/site.md "The Blog", The breadcrumb): the help
// centre's own bar (BreadcrumbBar, @liveworkspace/ui), rooted at the site's home, under this site's 64px header and on
// its `sm:px-6` column. It carries the page's BreadcrumbList, and is left out of the page's Markdown for agents.
// A guide's carries its search at the end.
export function BlogBreadcrumb({ items, end }: { items: BreadcrumbItem[]; end?: ReactNode }) {
  return (
    <BreadcrumbBar
      items={items}
      rootLabel="Home"
      layout="site"
      jsonLdOrigin={SITE_ORIGIN}
      skipForAgents
      end={end}
    />
  );
}
