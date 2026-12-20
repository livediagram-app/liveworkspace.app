import { ctaHref } from '@livesite/api-schema';
import { START_BLANK_HREF } from '@livesite/ui';
import { createLabelPrefix } from '@/lib/create-label';

// The blank site's card in the hero's fan (docs/specs/019-marketing/marketing-site.md "Hero"): a card among the
// template cards, held still in the middle, that opens a new site on its first page: Start Blank's own link, so it
// opens on the Blank Site with no templates offered over it. The slot was the tour's, until livesite has one.
const TITLE = 'Blank Site';

// The editor in small: the Desktop, Tablet and Phone switch over one empty page at Desktop, as a new site opens
// (livesite/docs/specs/004-interface-design/site-editor.md "The canvas": one page at one breakpoint at a time).
function FirstPage({ className = '' }: { className?: string }) {
  const segment = 'flex h-full flex-1 items-center justify-center rounded-[3px]';
  const line = 'h-[2px] rounded-full bg-slate-200';
  return (
    <span aria-hidden className={`flex flex-col items-center gap-1.5 sm:gap-2 ${className}`}>
      <span className="flex h-3 w-[70%] gap-[2px] rounded-[4px] bg-white p-[2px] ring-1 ring-slate-200 sm:h-4">
        <span className={`${segment} bg-cyan-100`}>
          <span className="h-[5px] w-[8px] rounded-[1px] ring-1 ring-cyan-600 sm:h-[6px] sm:w-[10px]" />
        </span>
        <span className={segment}>
          <span className="h-[6px] w-[5px] rounded-[1px] ring-1 ring-slate-400 sm:h-[8px] sm:w-[6px]" />
        </span>
        <span className={segment}>
          <span className="h-[6px] w-[3px] rounded-[1px] ring-1 ring-slate-400 sm:h-[8px] sm:w-[4px]" />
        </span>
      </span>
      <span className="flex w-full flex-1 flex-col gap-[3px] rounded-[3px] bg-white p-[3px] ring-1 ring-cyan-200 sm:gap-1 sm:p-1.5">
        <span className="h-[3px] w-1/3 rounded-full bg-cyan-500" />
        <span className="flex-1 rounded-[2px] bg-cyan-100" />
        <span className="grid grid-cols-3 gap-[3px]">
          <span className={line} />
          <span className={line} />
          <span className={line} />
        </span>
      </span>
    </span>
  );
}

export function HeroStartCard() {
  return (
    <a
      href={ctaHref(START_BLANK_HREF, 'Home.HeroBlank')}
      className="flex h-56 w-[6.5rem] flex-col gap-2 rounded-xl border border-cyan-200 bg-white p-2 text-slate-900 shadow-[0_30px_60px_-30px_var(--hero-card-shadow)] outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-cyan-400 sm:h-72 sm:w-56 sm:gap-3 sm:rounded-2xl sm:p-3 dark:border-transparent"
    >
      <span className="flex min-w-0 flex-col px-0.5 sm:px-1">
        <span className="truncate text-xs font-semibold sm:text-sm">
          <span className="sr-only">{createLabelPrefix(TITLE)}</span>
          {TITLE}
        </span>
        <span className="hidden truncate text-xs text-slate-600 sm:block">Start from nothing</span>
      </span>
      <span className="block min-h-0 flex-1 overflow-hidden rounded-lg bg-slate-50 p-2 sm:rounded-xl sm:p-3">
        <FirstPage className="h-full" />
      </span>
    </a>
  );
}
