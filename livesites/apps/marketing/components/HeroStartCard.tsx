import { ctaHref } from '@livesites/api-schema';
import { START_BLANK_HREF } from '@livesites/ui';
import { createLabelPrefix } from '@/lib/create-label';

// The blank site's card in the hero's fan (docs/specs/019-marketing/marketing-site.md "Hero"): a card among the
// template cards, held still in the middle, that opens a new site on its first page: Start Blank's own link, so it
// opens on the Blank Site with no templates offered over it. The slot was the tour's, until livesites has one.
const TITLE = 'Blank Site';

// The editor in small: the toolbar (the device selector at its left on Desktop, the galleries each a glyph and a
// name, then Describe and Preview Dark past a divider) over one page as a blank site opens, its header and footer
// with nothing between them yet but the line that adds a section (livesites/docs/specs/004-interface-design/
// site-editor.md "The canvas": one page on one device at a time).
function FirstPage({ className = '' }: { className?: string }) {
  const gallery = (
    <span className="flex flex-1 items-center gap-[2px]">
      <span className="size-[3px] shrink-0 rounded-[1px] ring-1 ring-slate-400 sm:size-[4px]" />
      <span className="h-[2px] flex-1 rounded-full bg-slate-300" />
    </span>
  );
  return (
    <span aria-hidden className={`flex flex-col items-center gap-1.5 sm:gap-2 ${className}`}>
      <span className="flex h-3 w-[88%] items-center gap-[3px] rounded-[4px] bg-white p-[2px] ring-1 ring-slate-200 sm:h-4 sm:gap-1">
        {/* The device selector: the monitor, its name and a caret, on the brand tint. */}
        <span className="flex h-full w-[30%] items-center gap-[2px] rounded-[3px] bg-cyan-50 px-[2px] sm:gap-[3px] sm:px-[3px]">
          <span className="h-[5px] w-[7px] shrink-0 rounded-[1px] ring-1 ring-cyan-700 sm:h-[6px] sm:w-[9px]" />
          <span className="h-[2px] flex-1 rounded-full bg-cyan-700" />
          <span className="size-[3px] shrink-0 rotate-45 border-b border-r border-cyan-700 sm:size-[4px]" />
        </span>
        {gallery}
        {gallery}
        {gallery}
        {/* Describe and Preview Dark, past the divider. */}
        <span className="h-[60%] w-px bg-slate-200" />
        <span className="size-[3px] shrink-0 rounded-full ring-1 ring-slate-500 sm:size-[4px]" />
        <span className="size-[3px] shrink-0 rounded-full ring-1 ring-slate-500 sm:size-[4px]" />
      </span>
      <span className="flex w-full flex-1 flex-col gap-[3px] bg-white p-[3px] shadow-[0_1px_3px_rgb(15_23_42/0.12)] sm:gap-1 sm:p-1.5">
        {/* The header: the site's name and its menu. */}
        <span className="flex items-center gap-[3px]">
          <span className="h-[3px] w-1/4 rounded-full bg-slate-700" />
          <span className="flex-1" />
          <span className="h-[2px] w-[10%] rounded-full bg-slate-300" />
          <span className="h-[2px] w-[10%] rounded-full bg-slate-300" />
        </span>
        {/* Nothing yet: the line that adds a section. */}
        <span className="flex flex-1 items-center gap-[3px]">
          <span className="h-px flex-1 bg-cyan-500" />
          <span className="relative size-[7px] shrink-0 rounded-full bg-cyan-700 sm:size-[9px]">
            <span className="absolute inset-x-[2px] top-1/2 h-px -translate-y-1/2 bg-white" />
            <span className="absolute inset-y-[2px] left-1/2 w-px -translate-x-1/2 bg-white" />
          </span>
          <span className="h-px flex-1 bg-cyan-500" />
        </span>
        {/* The footer. */}
        <span className="h-[2px] w-1/3 rounded-full bg-slate-200" />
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
