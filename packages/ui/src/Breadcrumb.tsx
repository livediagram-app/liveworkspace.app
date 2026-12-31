import type { ComponentType, ReactNode } from 'react';
import { breadcrumbJsonLd } from './breadcrumb-json-ld';
import { Glyph } from './icons/Glyph';
import { JsonLd } from './JsonLd';

// The breadcrumb trail every app's marketing site and help centre share: a
// home-icon root, chevron separators, and truncating labels.
//
// Two layers. BreadcrumbTrail is the trail alone, for a caller that brings its
// own bar (each app's marketing site draws a plain one at its own width).
// BreadcrumbBar, below, is the help centre's whole bar (sticky under the header,
// the BreadcrumbList from the same trail), which the liveworkspace Blog draws
// too so the two read and work alike (Work Tracker 2044).
//
// The link element is a prop rather than a fixed tag because the apps
// disagree there: the help centre routes with next/link, marketing and the
// site use plain anchors. Rendering the trail is the shared part; how a link
// navigates is the app's call.

export type BreadcrumbItem = {
  label: string;
  href?: string;
};

type LinkLike = ComponentType<{ href: string; className?: string; children?: ReactNode }>;

const AnchorLink: LinkLike = ({ href, className, children }) => (
  <a href={href} className={className}>
    {children}
  </a>
);

const HomeIcon = (
  <Glyph size={14} units={24} className="h-3.5 w-3.5" strokeLinecap="butt" strokeLinejoin="miter">
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-4 0a1 1 0 01-1-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 01-1 1"
    />
  </Glyph>
);

const ChevronIcon = (
  <Glyph
    size={14}
    units={24}
    className="h-3.5 w-3.5 shrink-0 text-slate-300 dark:text-slate-600"
    strokeLinecap="butt"
    strokeLinejoin="miter"
  >
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
  </Glyph>
);

/**
 * The root link plus one span per item, as a fragment: the caller supplies the
 * `<nav>` (and whatever bar wraps it), so each app keeps its own width,
 * padding, stickiness and structured data.
 *
 * An item without an `href` renders as plain text, which is how the last crumb
 * (the page you are already on) is meant to be passed.
 */
export function BreadcrumbTrail({
  items,
  rootLabel,
  rootHref = '/',
  linkComponent: Link = AnchorLink,
}: {
  items: BreadcrumbItem[];
  rootLabel: string;
  rootHref?: string;
  linkComponent?: LinkLike;
}) {
  // On a touch screen each link's tap area is 44px tall: padding the line keeps, a negative margin
  // gives back (a ::before pad would be clipped by `truncate`).
  return (
    <>
      <Link
        href={rootHref}
        className="flex shrink-0 items-center gap-1.5 transition-colors pointer-coarse:-my-3 pointer-coarse:py-3 hover:text-slate-900 dark:hover:text-slate-100"
      >
        {HomeIcon}
        {rootLabel}
      </Link>
      {items.map((item, i) => (
        <span key={i} className="flex min-w-0 items-center gap-2">
          {ChevronIcon}
          {item.href ? (
            <Link
              href={item.href}
              className="truncate transition-colors pointer-coarse:-my-3 pointer-coarse:py-3 hover:text-slate-900 dark:hover:text-slate-100"
            >
              {item.label}
            </Link>
          ) : (
            <span className="truncate text-slate-700 dark:text-slate-200">{item.label}</span>
          )}
        </span>
      ))}
    </>
  );
}

// Where the bar sits: under whose header it sticks, and on whose column its trail starts, so the home icon lines up
// with the logo above it. The help centre's header is 72px on a `md:px-8` column; the liveworkspace site's (its
// Blog) is 64px on `sm:px-6`. Literal class strings, so Tailwind finds them here.
const BAR_LAYOUT = {
  help: { top: 'top-18', column: 'md:px-8' },
  site: { top: 'top-16', column: 'sm:px-6' },
} as const;

export type BreadcrumbBarLayout = keyof typeof BAR_LAYOUT;

/**
 * The breadcrumb bar the help centre and the liveworkspace Blog share (liveworkspace/docs/specs/017-help/help-centre.md
 * "Breadcrumb bar"): a quiet slate band that sticks under the site header, the trail on the page's `max-w-7xl` column,
 * and, given `jsonLdOrigin`, the trail's BreadcrumbList rooted at the root crumb (none for the root alone, a
 * one-item list search engines reject). Pass the current page last, without an `href`, so it reads as text.
 */
export function BreadcrumbBar({
  items,
  rootLabel,
  rootHref = '/',
  linkComponent,
  layout = 'help',
  jsonLdOrigin,
  skipForAgents = false,
  end,
}: {
  items: BreadcrumbItem[];
  rootLabel: string;
  rootHref?: string;
  linkComponent?: LinkLike;
  layout?: BreadcrumbBarLayout;
  /** The absolute origin the hrefs sit under, for the BreadcrumbList; leave it out to emit none. */
  jsonLdOrigin?: string;
  /** Leave the bar out of the page's Markdown for agents (`data-agent-skip`). */
  skipForAgents?: boolean;
  /** What sits at the bar's far end, no taller than the trail's line needs (the blog's search on a guide). */
  end?: ReactNode;
}) {
  const { top, column } = BAR_LAYOUT[layout];
  return (
    <div
      {...(skipForAgents ? { 'data-agent-skip': '' } : {})}
      className={`sticky ${top} z-40 border-b border-slate-200 bg-slate-50/85 backdrop-blur dark:border-slate-800 dark:bg-slate-900/85`}
    >
      <div
        className={`mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-2.5 ${column}`}
      >
        <nav
          aria-label="Breadcrumb"
          className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400"
        >
          <BreadcrumbTrail
            items={items}
            rootLabel={rootLabel}
            rootHref={rootHref}
            {...(linkComponent ? { linkComponent } : {})}
          />
        </nav>
        {end}
      </div>
      {jsonLdOrigin !== undefined && items.length > 0 ? (
        <JsonLd
          data={breadcrumbJsonLd([
            { name: rootLabel, url: `${jsonLdOrigin}${rootHref}` },
            ...items.map((item) => ({
              name: item.label,
              url: item.href ? `${jsonLdOrigin}${item.href}` : undefined,
            })),
          ])}
        />
      ) : null}
    </div>
  );
}
