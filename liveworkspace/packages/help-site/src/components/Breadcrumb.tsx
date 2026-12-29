// Help-centre breadcrumb bar. The bar itself (the sticky slate band under the header, the home-icon root, chevron
// separators, truncating labels and the BreadcrumbList) is BreadcrumbBar in @liveworkspace/ui, shared with the
// liveworkspace Blog so the two read alike (Work Tracker 2044). This file only roots it at the help home, routes it
// with next/link and lays it on the help header's 72px, `md:px-8` column.
//
// Neither a server nor a client component of its own: the server pages render it, and so does the article
// shell in the browser, so the help centre's address comes in as a prop (HelpFacts.helpUrl).

import Link from 'next/link';
import { BreadcrumbBar, type BreadcrumbItem } from '@liveworkspace/ui';

export function Breadcrumb({ items, helpUrl }: { items: BreadcrumbItem[]; helpUrl: string }) {
  return (
    <BreadcrumbBar
      items={items}
      rootLabel="Help"
      linkComponent={Link}
      layout="help"
      jsonLdOrigin={helpUrl}
    />
  );
}
