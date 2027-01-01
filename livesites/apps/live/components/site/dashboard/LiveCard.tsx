'use client';
// Card 1, the live site (docs/specs/040-publishing/site-dashboard.md "What it shows, in order" 1): its picture, where it
// stands, its address, the publish button, and what has changed since (or, with nothing changed, its estimated speed).
import { useEffect } from 'react';
import { Button, lucideGlyph } from '@livesites/ui';
import { formatRelativeTime } from '@liveworkspace/ui/relative-time';
import {
  lucideDatabase,
  lucideFileText,
  lucidePanelTop,
  lucideSettings,
  lucideTriangleAlert,
  lucideCircleCheck,
} from '@liveworkspace/icons/lucide';
import { nameFrom } from '@livesites/site-build';
import type { Site } from '@livesites/design/site';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { PreviewButton } from '@/components/site/preview/PreviewButton';
import { usePublishBlocked } from '@/components/publish/PublishContents';
import { publishContents } from '@/components/publish/publish-checks';
import { publishLabel } from '@/components/publish/PublishFoot';
import { PublishSpeed } from '@/components/publish/PublishSpeed';
import { StateChip, useNow } from '@/components/publish/publish-ui';
import { openPublish, startPublish, usePublishState } from '@/components/publish/publish-store';
import { overviewWords, pagesWords, primaryAddressWords } from '@/components/publish/publish-words';
import { useChangedSourcesToPublish } from '@/components/publish/usePublishStatus';
import { changeRows, headline, type ChangeRow } from './dashboard-model';
import type { NeedsItem } from './dashboard-problems';
import {
  BrowserPicture,
  CopyLink,
  DashCard,
  OpenSiteIcon,
  PagePicture,
  SiteLink,
  TOUCH,
} from './dash-ui';

const GlyphOf = {
  header: lucideGlyph(lucidePanelTop, 16),
  footer: lucideGlyph(lucidePanelTop, 16),
  settings: lucideGlyph(lucideSettings, 16),
  source: lucideGlyph(lucideDatabase, 16),
  page: lucideGlyph(lucideFileText, 16),
};

/** Changes shown before "and 4 more". */
const SHOWN = 3;

export function LiveCard({
  site,
  status,
  siteName,
  problems,
}: {
  site: Site;
  status: PublishStatus;
  siteName: string;
  /** What Needs You lists, for the never-published card's things worth a look. */
  problems: readonly NeedsItem[];
}) {
  const run = usePublishState((s) => s.run);
  const running = !!run && run.outcome === null;
  const blocked = usePublishBlocked();
  const sources = useChangedSourcesToPublish();
  const now = useNow(60_000);
  const home = site.pages.find((p) => p.route === '/') ?? site.pages[0];
  const words = overviewWords(status, now, running);
  const live = status.state === 'live';
  const held = status.state === 'suspended' || status.state === 'taken-down';
  const never = status.state === 'never';
  // The address a first publish would offer, from the site's name as it is now (the status may be from before the site
  // had one). A site with no name of its own is given none.
  const named = site.settings.name.trim() || (/^untitled/i.test(siteName) ? '' : siteName.trim());
  const address = never
    ? named
      ? `${status.freeAddressBase.replace(/^https?:\/\/(www\.)?/, '')}${nameFrom(named)}`
      : null
    : primaryAddressWords(status);
  const url = live ? (status.address?.url ?? null) : null;
  const rows = live
    ? changeRows(
        status.changed ?? [],
        sources.map((s) => ({ key: s.key, name: s.source.name || 'Connected content' })),
      )
    : [];
  const upToDate = live && (status.changes ?? 0) === 0;
  const build = status.liveBuild;
  const speed = upToDate && build && build.speed.length > 0 ? build : null;
  const hasSide = never || !!speed || rows.length > 0;

  // A publish from here that is stopped opens the panel, which says why and where to fix it.
  const failed = run?.outcome === 'failed';
  useEffect(() => {
    if (failed) openPublish();
  }, [failed]);

  // A first publish chooses its address, and a guest signs in: both are the panel's.
  const press = () => {
    if (status.state === 'never' || !status.can.publish) openPublish();
    else void startPublish();
  };
  return (
    <DashCard
      part="publishing"
      label="Publishing"
      tint={live ? (upToDate ? 'green' : 'amber') : 'brand'}
      className="p-5 @2xl:p-6"
    >
      <div
        className={`grid gap-x-6 gap-y-6 @2xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] ${
          hasSide
            ? '@4xl:grid-cols-[minmax(200px,374px)_minmax(270px,1fr)_248px]'
            : '@4xl:grid-cols-[minmax(200px,374px)_minmax(270px,1fr)]'
        }`}
      >
        {home ? (
          <div className="min-w-0 self-center">
            <BrowserPicture site={site} pageId={home.id} address={address} muted={never} />
          </div>
        ) : null}
        <div className="flex min-w-0 flex-col items-start justify-center gap-2.5">
          <StateChip tone={words.tone}>{words.chip}</StateChip>
          <h3 className="max-w-full text-2xl font-bold leading-tight text-balance text-slate-900 dark:text-slate-50">
            {headline(status, siteName, running)}
          </h3>
          {url && address ? (
            <div className="flex w-full min-w-0 items-center gap-1">
              <SiteLink
                url={url}
                className="min-w-0 truncate rounded text-sm font-semibold text-brand-700 underline-offset-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-brand-500 pointer-coarse:py-3 phone:py-3 dark:text-brand-300"
              >
                <span data-dash-address="">{address}</span>
              </SiteLink>
              <CopyLink url={url} icon />
              <OpenSiteIcon url={url} />
            </div>
          ) : never && address ? (
            <p
              data-dash-address=""
              className="max-w-full truncate text-sm font-semibold text-brand-700 dark:text-brand-300"
            >
              {address}
            </p>
          ) : null}
          <p className="text-sm text-pretty text-slate-600 dark:text-slate-300">
            {never
              ? 'Goes live at a free address, and you can connect your own later.'
              : live && build
                ? `Published ${formatRelativeTime(Math.max(0, now - build.at))}${build.by ? ` by ${build.by}` : ''}`
                : words.line}
          </p>
          {held ? null : (
            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              <Button
                size="md"
                className={TOUCH}
                variant={upToDate ? 'secondary' : 'primary'}
                busy={running}
                disabled={blocked && !running}
                onClick={press}
              >
                {publishLabel(status, running)}
              </Button>
              <PreviewButton className={TOUCH} />
            </div>
          )}
          <span className="sr-only" aria-live="polite">
            {run?.outcome === 'done' ? 'Published. Your site is live.' : ''}
          </span>
        </div>
        {hasSide ? (
          <div className="flex min-w-0 flex-col justify-center border-t border-slate-100 pt-5 @2xl:col-span-2 @4xl:col-span-1 @4xl:border-l @4xl:border-t-0 @4xl:pl-6 @4xl:pt-0 dark:border-slate-800">
            {speed ? (
              <PublishSpeed build={speed} showFixes={false} layout="rows" />
            ) : never ? (
              <WhatGetsPublished site={site} problems={problems.length} />
            ) : (
              <WhatChanged site={site} rows={rows} />
            )}
          </div>
        ) : null}
      </div>
    </DashCard>
  );
}

const PagesGlyph = lucideGlyph(lucideFileText, 16);
const WarnGlyph = lucideGlyph(lucideTriangleAlert, 16);
const OkGlyph = lucideGlyph(lucideCircleCheck, 16);

/** Before a first publish: the pages that go out, and whether anything is worth a look first. */
function WhatGetsPublished({ site, problems }: { site: Site; problems: number }) {
  const contents = publishContents(site);
  const stop = contents.notes.find((n) => n.blocking);
  const look = stop
    ? { title: 'Not ready to publish', line: stop.message }
    : problems > 0
      ? {
          title: `${problems} ${problems === 1 ? 'thing' : 'things'} worth a look`,
          line: problems === 1 ? 'It doesn’t stop the publish' : 'None of them stops the publish',
        }
      : { title: 'Nothing to fix', line: 'Every page is ready' };
  const warn = !!stop || problems > 0;
  const Look = warn ? WarnGlyph : OkGlyph;
  return (
    <section aria-labelledby="site-dashboard-published" className="flex flex-col gap-2">
      <h4
        id="site-dashboard-published"
        className="text-[13px] font-semibold text-slate-900 dark:text-slate-100"
      >
        What Gets Published
      </h4>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
        {[
          {
            key: 'pages',
            Glyph: PagesGlyph,
            tint: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
            title: pagesWords(contents.pages),
            line: contents.pagesLine,
          },
          {
            key: 'look',
            Glyph: Look,
            tint: warn
              ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
              : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
            ...look,
          },
        ].map(({ key, Glyph, tint, title, line }) => (
          <li key={key} className="flex items-center gap-3 py-2.5">
            <span
              aria-hidden
              className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${tint}`}
            >
              <Glyph />
            </span>
            <div className="min-w-0 leading-snug">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</p>
              <p className="text-[13px] text-pretty text-slate-600 dark:text-slate-400">{line}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function WhatChanged({ site, rows }: { site: Site; rows: readonly ChangeRow[] }) {
  const more = rows.length - SHOWN;
  return (
    <section aria-labelledby="site-dashboard-changed" className="flex flex-col gap-3">
      <h4
        id="site-dashboard-changed"
        className="text-[13px] font-semibold text-slate-900 dark:text-slate-100"
      >
        What Has Changed
      </h4>
      <ul className="grid gap-3 @2xl:grid-cols-3 @4xl:grid-cols-1">
        {rows.slice(0, SHOWN).map((r) => (
          <li key={r.key} className="flex items-center gap-3">
            <ChangePicture site={site} row={r} />
            <div className="min-w-0 leading-snug">
              <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                {r.name}
              </p>
              <p className="text-[13px] text-pretty text-slate-600 dark:text-slate-400">{r.what}</p>
            </div>
          </li>
        ))}
      </ul>
      {more > 0 ? (
        <p className="text-[13px] text-slate-600 dark:text-slate-400">
          And {more} more {more === 1 ? 'change' : 'changes'}
        </p>
      ) : null}
    </section>
  );
}

const PICTURE =
  'h-9 w-[58px] shrink-0 overflow-hidden rounded-[5px] ring-1 ring-slate-900/12 dark:ring-white/14';

function ChangePicture({ site, row }: { site: Site; row: ChangeRow }) {
  const { picture } = row;
  if (picture.kind === 'page' && site.pages.some((p) => p.id === picture.pageId))
    return (
      <span className={`block ${PICTURE}`}>
        <PagePicture site={site} pageId={picture.pageId} className="size-full" />
      </span>
    );
  if (picture.kind === 'theme') {
    const { background, surface, accent, text } = site.theme.palette;
    return (
      <span aria-hidden className={`flex ${PICTURE}`}>
        {[background, surface, accent, text].map((c, i) => (
          <span key={i} className="flex-1" style={{ background: c }} />
        ))}
      </span>
    );
  }
  const Glyph = row.key.startsWith('source:')
    ? GlyphOf.source
    : (GlyphOf[row.key as keyof typeof GlyphOf] ?? GlyphOf.page);
  return (
    <span
      aria-hidden
      className={`flex items-center justify-center bg-slate-50 text-slate-500 dark:bg-slate-800 dark:text-slate-400 ${PICTURE}`}
    >
      <Glyph />
    </span>
  );
}
