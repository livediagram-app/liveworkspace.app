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
} from '@liveworkspace/icons/lucide';
import type { Site } from '@livesites/design/site';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { PreviewButton } from '@/components/site/preview/PreviewButton';
import { usePublishBlocked } from '@/components/publish/PublishContents';
import { publishLabel } from '@/components/publish/PublishFoot';
import { PublishSpeed } from '@/components/publish/PublishSpeed';
import { StateChip, useNow } from '@/components/publish/publish-ui';
import { openPublish, startPublish, usePublishState } from '@/components/publish/publish-store';
import { overviewWords, primaryAddressWords } from '@/components/publish/publish-words';
import { useChangedSourcesToPublish } from '@/components/publish/usePublishStatus';
import { changeRows, headline, type ChangeRow } from './dashboard-model';
import { BrowserPicture, CopyLink, DashCard, OpenSite, PagePicture, TOUCH } from './dash-ui';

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
}: {
  site: Site;
  status: PublishStatus;
  siteName: string;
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
  const address = primaryAddressWords(status);
  const url = live ? (status.address?.url ?? null) : null;
  const rows = live
    ? changeRows(
        status.changed ?? [],
        sources.map((s) => ({ key: s.key, name: s.source.name || 'Connected content' })),
      )
    : [];
  const upToDate = live && (status.changes ?? 0) === 0;
  const build = status.liveBuild;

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
      <div className="grid gap-x-7 gap-y-6 @2xl:grid-cols-[240px_minmax(0,1fr)] @4xl:grid-cols-[240px_minmax(0,1fr)_280px]">
        {home ? (
          <div className="phone:hidden">
            <BrowserPicture
              site={site}
              pageId={home.id}
              address={
                address ??
                `${status.freeAddressBase.replace(/^https?:\/\/(www\.)?/, '')}${status.suggestion}`
              }
            />
          </div>
        ) : null}
        <div className="flex min-w-0 flex-col items-start justify-center gap-3">
          <StateChip tone={words.tone}>{words.chip}</StateChip>
          <div className="min-w-0 max-w-full">
            <h3 className="text-[22px] font-bold leading-tight text-balance text-slate-900 dark:text-slate-50">
              {headline(status, siteName, running)}
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {status.state === 'never'
                ? 'It gets a free address, and you can connect your own later.'
                : live && build
                  ? `Published ${formatRelativeTime(Math.max(0, now - build.at))}${build.by ? ` by ${build.by}` : ''}`
                  : words.line}
            </p>
          </div>
          {url && address ? (
            <div className="flex max-w-full flex-wrap items-center gap-2">
              <p
                data-dash-address=""
                className="min-w-0 max-w-full truncate text-sm font-medium text-slate-900 dark:text-slate-100"
              >
                {address}
              </p>
              <span className="flex gap-2">
                <CopyLink url={url} />
                <OpenSite url={url} />
              </span>
            </div>
          ) : null}
          {held ? null : (
            <div className="flex flex-wrap items-center gap-2 pt-1">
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
        {upToDate && build && build.speed.length > 0 ? (
          <div className="min-w-0 border-t border-slate-100 pt-5 @2xl:col-span-2 @4xl:col-span-1 @4xl:border-l @4xl:border-t-0 @4xl:pl-7 @4xl:pt-0 dark:border-slate-800">
            <PublishSpeed build={build} showFixes={false} />
          </div>
        ) : rows.length > 0 ? (
          <div className="min-w-0 border-t border-slate-100 pt-5 @2xl:col-span-2 @4xl:col-span-1 @4xl:border-l @4xl:border-t-0 @4xl:pl-7 @4xl:pt-0 dark:border-slate-800">
            <WhatChanged site={site} rows={rows} />
          </div>
        ) : null}
      </div>
    </DashCard>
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
              <p className="truncate text-[13px] text-slate-600 dark:text-slate-400">{r.what}</p>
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
