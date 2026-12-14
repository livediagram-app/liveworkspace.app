'use client';

// Publish Roadmap's status strip (docs/specs/026-plan/public-roadmap.md "The dialog"), under the header: where the
// roadmap stands. Not published: a grey mark and what publishing does. Published: the green Live mark, the link in
// the shared copy-link field and Open Roadmap. On a phone, the mark and Open Roadmap share the first row and the
// link takes the next, whole.
import { CopyLinkField, Tooltip, buttonClassName, lucideGlyph } from '@liveplanner/ui';
import { lucideExternalLink } from '@liveworkspace/icons/lucide';

const ExternalIcon = lucideGlyph(lucideExternalLink, 14);

const STRIP = 'shrink-0 border-b px-4 py-3 sm:px-6';

export function RoadmapStatus({
  url,
  onCopied,
}: {
  // The live link, or null while it is not published.
  url: string | null;
  onCopied: () => void;
}) {
  if (!url) {
    return (
      <div
        className={`${STRIP} border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900/60`}
        data-roadmap-status="draft"
      >
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-200">
            <span aria-hidden className="size-2 rounded-full bg-slate-400 dark:bg-slate-500" />
            Not published
          </span>
          <span className="text-slate-600 dark:text-slate-300">
            Only your team sees this board. Publish it to get a link.
          </span>
        </p>
      </div>
    );
  }
  return (
    <div
      className={`${STRIP} grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 border-emerald-200/80 bg-emerald-50/70 md:grid-cols-[auto_1fr_auto] dark:border-emerald-500/20 dark:bg-emerald-500/[0.07]`}
      data-roadmap-status="published"
      data-roadmap-link=""
    >
      <p className="flex items-center gap-2 text-sm font-semibold text-emerald-800 dark:text-emerald-200">
        <span
          aria-hidden
          className="size-2.5 rounded-full bg-emerald-500 ring-4 ring-emerald-500/15 dark:bg-emerald-400 dark:ring-emerald-400/15"
        />
        Live
        <span className="sr-only">: your roadmap is published.</span>
      </p>
      <CopyLinkField
        value={url}
        linkLabel="Roadmap link"
        copiedMessage="Roadmap link copied"
        onCopied={onCopied}
        className="col-span-2 row-start-2 md:col-span-1 md:col-start-2 md:row-start-1"
      />
      <Tooltip label="Open Roadmap">
        <a
          href={url}
          target="_blank"
          rel="noopener"
          className={`${buttonClassName({ variant: 'secondary', size: 'sm' })} col-start-2 row-start-1 h-10 md:col-start-3`}
        >
          <ExternalIcon />
          Open Roadmap
        </a>
      </Tooltip>
    </div>
  );
}
