import { ctaHref } from '@livesite/api-schema';
import { START_BLANK_HREF } from '@livesite/ui';
import { createLabelPrefix } from '@/lib/create-label';

// The blank site's card in the hero's fan (docs/specs/019-marketing/marketing-site.md "Hero"): a card among the
// template cards, held still in the middle, that opens a new site on its first page: Start Blank's own link, so it
// opens on the Blank Site with no templates offered over it. The slot was the tour's, until livesite has one.
const TITLE = 'Blank Site';

// The editor in small: the toolbar (the device selector at its left on Desktop, then the galleries) over one empty
// page, as a new site opens (livesite/docs/specs/004-interface-design/site-editor.md "The canvas": one page on one
// device at a time).
function FirstPage({ className = '' }: { className?: string }) {
  const line = 'h-[2px] rounded-full bg-slate-200';
  return (
    <span aria-hidden className={`flex flex-col items-center gap-1.5 sm:gap-2 ${className}`}>
      <span className="flex h-3 w-[78%] items-center gap-[3px] rounded-[4px] bg-white p-[2px] ring-1 ring-slate-200 sm:h-4 sm:gap-1">
        {/* The device selector: the monitor, its name and a caret, on the brand tint. */}
        <span className="flex h-full w-[38%] items-center gap-[2px] rounded-[3px] bg-cyan-100 px-[2px] sm:gap-[3px] sm:px-[3px]">
          <span className="h-[5px] w-[7px] shrink-0 rounded-[1px] ring-1 ring-cyan-600 sm:h-[6px] sm:w-[9px]" />
          <span className="h-[2px] flex-1 rounded-full bg-cyan-600" />
          <span className="size-[3px] shrink-0 rotate-45 border-b border-r border-cyan-700 sm:size-[4px]" />
        </span>
        {/* The galleries. */}
        <span className="h-[2px] flex-1 rounded-full bg-slate-300" />
        <span className="h-[2px] flex-1 rounded-full bg-slate-300" />
        <span className="h-[2px] w-[10%] rounded-full bg-slate-300" />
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
