'use client';
// The dashboard's shared parts (docs/specs/040-publishing/blueprints/site-dashboard.md "Presentation"): a card, its
// heading, a picture of a page, a small tag and a thin bar.
import { useMemo, type ReactNode } from 'react';
import { lucideGlyph, Button, Tooltip, useCopiedFlash } from '@livesites/ui';
import { lucideCheck, lucideCopy, lucideExternalLink } from '@liveworkspace/icons/lucide';
import type { Site } from '@livesites/design/site';
import { lookUrl } from '@livesites/api-schema/site-visits';
import type { Tone } from '@/components/publish/publish-words';
import { renderEditorPage } from '../site-render-cache';
import { TopOfPage } from '../start/template-preview';

const CopyIcon = lucideGlyph(lucideCopy, 14);
const CheckIcon = lucideGlyph(lucideCheck, 14);
const OpenIcon = lucideGlyph(lucideExternalLink, 14);

/** The places the sidebar's links jump to. */
export const DASH_PARTS = ['publishing', 'needs', 'visits', 'pages', 'from'] as const;
export type DashPart = (typeof DASH_PARTS)[number];
/** A card with no link of its own in the sidebar: there only while the site has timed changes, or rules to offer. */
type CardPart = DashPart | 'timed' | 'rules';
export const dashPartId = (part: CardPart) => `site-dashboard-${part}`;

const TINT = {
  brand: 'before:from-cyan-100/70 dark:before:from-cyan-500/10',
  amber: 'before:from-amber-100/70 dark:before:from-amber-500/10',
  green: 'before:from-emerald-100/70 dark:before:from-emerald-500/10',
  violet: 'before:from-violet-100/60 dark:before:from-violet-500/10',
  slate: 'before:from-slate-100 dark:before:from-slate-700/20',
} as const;

/** A card: a hairline border, 16 px corners and one soft tint in its top right corner. */
export function DashCard({
  part,
  label,
  tint,
  className = '',
  children,
}: {
  part: CardPart;
  /** Its name, where its heading is not the card's own words. */
  label?: string;
  tint: keyof typeof TINT;
  className?: string;
  children: ReactNode;
}) {
  const id = dashPartId(part);
  return (
    <section
      id={id}
      data-dash-card={part}
      // Focused by its jump link, so the keyboard carries on from here.
      tabIndex={-1}
      {...(label ? { 'aria-label': label } : { 'aria-labelledby': `${id}-title` })}
      className={`relative isolate scroll-mt-[76px] overflow-hidden rounded-2xl border border-slate-200 bg-white outline-none before:pointer-events-none before:absolute before:-right-24 before:-top-24 before:-z-10 before:size-72 before:rounded-full before:bg-radial before:to-transparent before:to-70% focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-800 dark:bg-slate-900 ${TINT[tint]} ${className}`}
    >
      {children}
    </section>
  );
}

export function CardTitle({
  part,
  children,
  aside,
}: {
  part: CardPart;
  children: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
      <h3
        id={`${dashPartId(part)}-title`}
        className="text-[15px] font-semibold text-slate-900 dark:text-slate-50"
      >
        {children}
      </h3>
      {aside ? <p className="text-[13px] text-slate-600 dark:text-slate-400">{aside}</p> : null}
    </div>
  );
}

const TAG: Record<Tone, string> = {
  live: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-200',
  pending: 'bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100',
  idle: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  warning: 'bg-amber-50 text-amber-900 dark:bg-amber-950/60 dark:text-amber-100',
  error: 'bg-red-50 text-red-800 dark:bg-red-950/60 dark:text-red-200',
};

export function Tag({ tone, children }: { tone: Tone; children: ReactNode }) {
  return (
    <span
      data-dash-tag={tone}
      className={`inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-semibold tabular-nums whitespace-nowrap ${TAG[tone]}`}
    >
      <span className="text-optical-line">{children}</span>
    </span>
  );
}

/** A share of a whole, as a thin bar: its number is always beside it in words. */
export function Bar({ share }: { share: number }) {
  return (
    <span
      aria-hidden
      className="block h-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800"
    >
      <span
        className="block h-full rounded-full bg-brand-600 dark:bg-brand-400"
        style={{ width: `${Math.max(share > 0 ? 2 : 0, Math.min(100, share * 100))}%` }}
      />
    </span>
  );
}

/** The top of a page as the canvas draws it now. */
export function PagePicture({
  site,
  pageId,
  className = '',
}: {
  site: Site;
  pageId: string;
  className?: string;
}) {
  const render = useMemo(() => {
    const out = renderEditorPage(site, pageId);
    return { ...out, sections: out.sections.slice(0, 3) };
  }, [site, pageId]);
  return (
    <TopOfPage
      render={(near) => (near ? render : null)}
      className={`bg-white dark:bg-slate-800 ${className}`}
    />
  );
}

/** A page in a small browser window, its address in the bar. */
export function BrowserPicture({
  site,
  pageId,
  address,
  muted = false,
}: {
  site: Site;
  pageId: string;
  /** Null where there is none to show yet. */
  address: string | null;
  /** Greyed: not on the web yet. */
  muted?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm shadow-slate-900/5 dark:border-slate-700 dark:bg-slate-800">
      <div
        aria-hidden
        className="flex h-7 items-center gap-2 border-b border-slate-200 bg-slate-50 px-2.5 dark:border-slate-700 dark:bg-slate-800"
      >
        <span className="flex gap-1">
          {[0, 1, 2].map((i) => (
            <span key={i} className="size-1.5 rounded-full bg-slate-300 dark:bg-slate-600" />
          ))}
        </span>
        {address ? (
          <span className="min-w-0 flex-1 truncate rounded bg-white px-2 py-0.5 text-center text-[10px] text-slate-600 ring-1 ring-slate-900/5 dark:bg-slate-900 dark:text-slate-300 dark:ring-white/10">
            {address}
          </span>
        ) : null}
      </div>
      <PagePicture
        site={site}
        pageId={pageId}
        className={`aspect-[16/10] w-full ${muted ? 'opacity-70 grayscale' : ''}`}
      />
    </div>
  );
}

/** A finger's 44 px on a phone. */
export const TOUCH = 'phone:min-h-11';

/** An icon beside the address: 32 px for a pointer, 44 for a finger. */
const ICON_BUTTON =
  'flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-600 outline-none transition-colors duration-micro hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-brand-500 active:bg-slate-200 motion-reduce:transition-none pointer-coarse:size-11 phone:size-11 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white';

function useCopy(url: string) {
  const { copied, flash } = useCopiedFlash();
  const copy = () =>
    void navigator.clipboard?.writeText(url).then(
      () => flash(),
      () => {},
    );
  return { copied, copy };
}

export function CopyLink({
  url,
  icon = false,
}: {
  url: string;
  /** The icon alone, named by its label and tooltip. */
  icon?: boolean;
}) {
  const { copied, copy } = useCopy(url);
  const words = copied ? 'Copied' : 'Copy Link';
  const glyph = copied ? <CheckIcon aria-hidden /> : <CopyIcon aria-hidden />;
  return (
    <>
      {icon ? (
        <Tooltip label={words}>
          <button type="button" aria-label={words} className={ICON_BUTTON} onClick={copy}>
            {glyph}
          </button>
        </Tooltip>
      ) : (
        <Button size="sm" variant="secondary" className={TOUCH} onClick={copy}>
          {glyph}
          {words}
        </Button>
      )}
      <span className="sr-only" aria-live="polite">
        {copied ? 'Link copied' : ''}
      </span>
    </>
  );
}

/** A link to the published site from the editor: marked as a look, and not `noreferrer`, so nothing of it is counted
 *  (site-dashboard.md "What is counted"). */
export function SiteLink({
  url,
  className,
  label,
  children,
}: {
  url: string;
  className: string;
  label?: string;
  children: ReactNode;
}) {
  return (
    <a
      href={lookUrl(url)}
      target="_blank"
      rel="noopener"
      {...(label ? { 'aria-label': label } : {})}
      data-dash-site-link=""
      className={className}
    >
      {children}
    </a>
  );
}

export function OpenSiteIcon({ url }: { url: string }) {
  return (
    <Tooltip label="Open Site">
      <SiteLink url={url} label="Open Site" className={ICON_BUTTON}>
        <OpenIcon aria-hidden />
      </SiteLink>
    </Tooltip>
  );
}
