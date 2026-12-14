import type { Metadata } from 'next';

// The help URLs that have moved (liveworkspace/docs/specs/017-help/help-centre.md). The help app is a static export, so a retired
// path keeps resolving through a stub page that renders `Redirect` with `href` and `label`. Each stub is noindex and
// names the new page canonical, so search engines consolidate on it rather than on the thin redirect.
//
// What a stub says is the same in every product but for the product's name or what it calls its work; those come in
// as arguments. The page file stays in each app (the app router needs it) and reads:
//
//   const moved = termsMoved('livedesign');
//   export const metadata = moved.metadata;
//   export default function TermsRedirectPage() {
//     return <Redirect href={moved.href} label={moved.label} />;
//   }

/** A moved help URL: where it goes, the words of its fallback link, and the stub's metadata. */
export interface MovedPage {
  /** An absolute path including the `/help` basePath, or a full URL. */
  href: string;
  /** The fallback link reads "read the {label} here". */
  label: string;
  metadata: Metadata;
}

function moved(href: string, label: string, title: string, description: string): MovedPage {
  return {
    href,
    label,
    metadata: {
      title,
      description,
      robots: { index: false, follow: true },
      alternates: { canonical: href },
    },
  };
}

// The policies cover every liveworkspace app, so they live on liveworkspace.app.
const LIVEWORKSPACE_URL = 'https://www.liveworkspace.app';

/** /help/policies/terms: liveworkspace.app's terms of use. */
export function termsMoved(product: string): MovedPage {
  return moved(
    `${LIVEWORKSPACE_URL}/terms`,
    'terms of use',
    'Terms of Use',
    `The terms of use for ${product} are liveworkspace's, on liveworkspace.app.`,
  );
}

/** liveplanner's /help/tabs/add-to-project: Add to Plan is gone, and Using Tabs says what happens to tabs already shared. */
export const addToPlanMoved: MovedPage = moved(
  '/help/tabs/using-tabs/#tabs-in-more-than-one-plan',
  'Using Tabs guide',
  'Using Tabs',
  'Add to Plan is gone: a tab belongs to one plan, and tabs already shared stay shared.',
);
