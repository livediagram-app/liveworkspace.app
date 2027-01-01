'use client';

// The overview (docs/specs/040-publishing/publishing.md "The Publish panel" 1): the home page's picture beside the
// site's state, so it is clear at a glance what is on the web. The picture is the top of the home page as the frame
// draws it now (the Pages panel's own TopOfPage), so it follows every edit with no request.
import { useMemo } from 'react';
import type { PublishStatus } from '@livesites/api-schema/publish';
import { HOME_ROUTE } from '@livesites/design/site';
import { renderEditorPage } from '@/components/site/site-render-cache';
import { TopOfPage } from '@/components/site/start/template-preview';
import { useSite } from '@/components/site/useSite';
import { StateChip, useNow } from './publish-ui';
import { overviewWords } from './publish-words';

export function PublishOverview({
  status,
  running,
  reader = false,
}: {
  status: PublishStatus;
  running: boolean;
  /** For someone who only reads the panel. */
  reader?: boolean;
}) {
  const { site } = useSite();
  const home = site?.pages.find((p) => p.route === HOME_ROUTE) ?? site?.pages[0] ?? null;
  // The header and the first section, as the Pages panel's rows draw them.
  const render = useMemo(() => {
    if (!site || !home) return null;
    const out = renderEditorPage(site, home.id);
    return { ...out, sections: out.sections.slice(0, 2) };
  }, [site, home]);
  const now = useNow(60_000);
  const words = overviewWords(status, now, running, reader);
  return (
    <div data-publish-overview="" className="flex items-center gap-4">
      <span
        data-publish-thumbnail=""
        className="block aspect-[16/10] w-32 shrink-0 overflow-hidden rounded-lg bg-white ring-1 ring-slate-900/10 dark:bg-slate-800 dark:ring-white/12"
      >
        {render ? (
          <TopOfPage render={(near) => (near ? render : null)} className="size-full" />
        ) : null}
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <StateChip tone={words.tone}>{words.chip}</StateChip>
        <p className="text-[13px] leading-snug text-pretty text-slate-600 dark:text-slate-300">
          {words.line}
        </p>
      </div>
    </div>
  );
}
