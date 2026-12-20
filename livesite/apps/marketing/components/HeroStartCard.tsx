import { ctaHref } from '@livesite/api-schema';
import { START_BLANK_HREF } from '@livesite/ui';
import { createLabelPrefix } from '@/lib/create-label';

// The blank site's card in the hero's fan (docs/specs/019-marketing/marketing-site.md "Hero"): a card among the
// template cards, held still in the middle, that opens a new site on its first page at the three sizes it is laid out
// at: Start Blank's own link, so it opens on the Blank Site with no templates offered over it. The slot was the tour's,
// until livesite has one.
const TITLE = 'Blank Site';

// A page drawn at Desktop, Tablet and Phone side by side, the way the editor's canvas shows every route.
function Breakpoints({ className = '' }: { className?: string }) {
  const frame = 'flex flex-col gap-[3px] rounded-[3px] bg-white p-[3px] ring-1 ring-cyan-200';
  const bar = 'h-[3px] rounded-full bg-cyan-500';
  const line = 'h-[2px] rounded-full bg-slate-200';
  return (
    <span aria-hidden className={`flex items-end justify-center gap-1.5 ${className}`}>
      <span className={`${frame} h-[62%] w-[46%]`}>
        <span className={`${bar} w-1/3`} />
        <span className="flex-1 rounded-[2px] bg-cyan-100" />
        <span className="grid grid-cols-3 gap-[3px]">
          <span className={line} />
          <span className={line} />
          <span className={line} />
        </span>
      </span>
      <span className={`${frame} h-[52%] w-[28%]`}>
        <span className={`${bar} w-1/2`} />
        <span className="flex-1 rounded-[2px] bg-cyan-100" />
        <span className="grid grid-cols-2 gap-[3px]">
          <span className={line} />
          <span className={line} />
        </span>
      </span>
      <span className={`${frame} h-[44%] w-[15%]`}>
        <span className={`${bar} w-2/3`} />
        <span className="flex-1 rounded-[2px] bg-cyan-100" />
        <span className={line} />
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
        <Breakpoints className="h-full" />
      </span>
    </a>
  );
}
