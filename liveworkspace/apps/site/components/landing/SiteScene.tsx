import { BrandMark } from '@liveworkspace/brand';
import { BrowserWindow, workAddress } from '@liveworkspace/marketing-site/components/BrowserWindow';
import { MockText } from '@liveworkspace/marketing-site/components/MockText';
import type { CSSProperties, ReactNode } from 'react';

// livesites's work on the front door (liveworkspace/docs/specs/010-site/site.md "The front door"), in its section's
// place for a tour until livesites's tour is cut: a bakery's site being built in the editor, the same Harbour & Hearth
// the livesites marketing site builds. The home page at two of its breakpoints side by side, Desktop and Phone, the
// same sections reflowed down to the order band; the hero's heading selected, with Kai editing it. Drawn on a 640-wide grid in `em` (the screen's font size is a 64th of the window's width, so 1em is 10
// design pixels) and scales as one picture. Decorative: the window is one image to assistive tech, named by its label,
// and every word inside is drawn from an attribute (MockText).

const SCREEN: CSSProperties = { fontSize: 'calc(100cqw / 64)' };

const NAME = 'Harbour & Hearth';
const LABEL =
  'A bakery’s website being built in livesites: its home page at Desktop and Phone side by side, with Kai editing the heading';

// The site's pages, in its nav.
const NAV = ['Menu', 'Visit', 'Journal'];

// The section under the hero: what the bakery bakes.
const DISHES = ['Loaves', 'Pastries', 'Coffee'];

// Who else is in the site, as the bar's stack of initials.
const PEOPLE = [
  { initials: 'KA', colour: '#c2410c' },
  { initials: 'PR', colour: '#7c3aed' },
];

// A breakpoint's name over its frame, as the editor labels them.
function Breakpoint({ name, width }: { name: string; width: string }) {
  return (
    <span className="flex items-center gap-[0.5em] pb-[0.6em] text-[0.95em] leading-none">
      <MockText text={name} className="font-semibold text-slate-700 dark:text-slate-200" />
      <MockText text={width} className="text-slate-500 tabular-nums dark:text-slate-400" />
    </span>
  );
}

// The hero's picture: a harbour at dawn, in the site's own cyan.
function Harbour({ className = '' }: { className?: string }) {
  return (
    <span
      className={`relative block overflow-hidden bg-gradient-to-b from-cyan-200 to-cyan-50 dark:from-cyan-900 dark:to-slate-800 ${className}`}
    >
      <svg
        viewBox="0 0 100 60"
        preserveAspectRatio="none"
        className="absolute inset-0 size-full"
        fill="none"
      >
        <circle cx="72" cy="22" r="8" className="fill-amber-200 dark:fill-amber-300/70" />
        <path
          d="M0 40 Q12 34 25 40 T50 40 T75 40 T100 40 V60 H0Z"
          className="fill-cyan-500/50 dark:fill-cyan-500/40"
        />
        <path
          d="M0 47 Q12 42 25 47 T50 47 T75 47 T100 47 V60 H0Z"
          className="fill-cyan-700/60 dark:fill-cyan-700/60"
        />
        <path
          d="M30 38 h14 l-3 4 h-8z M37 38 v-12 l6 10z"
          className="fill-white dark:fill-slate-200"
        />
      </svg>
    </span>
  );
}

// A dish's card: its picture and its name.
function Dish({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span
      className={`flex flex-col overflow-hidden rounded-[0.5em] border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900 ${className}`}
    >
      <span className="h-[3.2em] bg-gradient-to-br from-amber-100 to-cyan-100 dark:from-amber-400/20 dark:to-cyan-400/20" />
      <span className="flex flex-col gap-[0.35em] p-[0.6em]">
        <MockText
          text={name}
          className="text-[0.85em] leading-none font-semibold text-slate-800 dark:text-slate-100"
        />
        <span className="h-[0.35em] w-4/5 rounded-full bg-slate-200 dark:bg-slate-700" />
      </span>
    </span>
  );
}

// The site's logo: a wave in a disc and its name.
function Logo({ size = 1 }: { size?: number }) {
  return (
    <span className="flex items-center gap-[0.4em]" style={{ fontSize: `${size}em` }}>
      <span className="flex size-[1.5em] items-center justify-center rounded-full bg-cyan-700 dark:bg-cyan-400">
        <svg
          viewBox="0 0 16 16"
          className="size-[1em]"
          fill="none"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M2 9.5c2-2 4-2 6 0s4 2 6 0" className="stroke-white dark:stroke-slate-950" />
        </svg>
      </span>
      <MockText
        text="Harbour"
        className="text-[1.05em] leading-none font-bold tracking-tight text-slate-900 dark:text-white"
      />
    </span>
  );
}

// The selection round the heading Kai is editing: the editor's cyan ring with a handle at each corner and its kind.
function Selected({ children }: { children: ReactNode }) {
  return (
    <span className="relative block">
      {children}
      <span className="pointer-events-none absolute -inset-[0.4em] rounded-[0.2em] ring-[0.15em] ring-cyan-600 dark:ring-cyan-400" />
      {[
        '-top-[0.65em] -left-[0.65em]',
        '-top-[0.65em] -right-[0.65em]',
        '-bottom-[0.65em] -left-[0.65em]',
        '-right-[0.65em] -bottom-[0.65em]',
      ].map((corner) => (
        <span
          key={corner}
          className={`absolute size-[0.55em] rounded-[0.1em] border-[0.12em] border-cyan-600 bg-white dark:border-cyan-400 dark:bg-slate-900 ${corner}`}
        />
      ))}
      <span className="absolute -top-[2em] -left-[0.4em] rounded-[0.3em] bg-cyan-700 px-[0.5em] py-[0.25em] text-[0.8em] leading-none font-semibold text-white">
        <MockText text="Heading" />
      </span>
    </span>
  );
}

// Kai's pointer and name tag, in the screen's `em`.
function Kai({ style }: { style: CSSProperties }) {
  const colour = '#c2410c';
  return (
    <span className="lw-drift-a pointer-events-none absolute flex items-start" style={style}>
      <svg viewBox="0 0 16 16" className="size-[1.8em] drop-shadow-sm">
        <path
          d="M2 1.5 13.5 7 8 8.5 5.5 14z"
          fill={colour}
          stroke="white"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="mt-[1.3em] -ml-[0.3em] rounded-[0.5em] px-[0.6em] py-[0.3em] text-[1em] leading-none font-semibold whitespace-nowrap text-white shadow-md"
        style={{ backgroundColor: colour }}
      >
        <MockText text="Kai" />
      </span>
    </span>
  );
}

// The home page at Desktop: the nav across the top, the hero with its words beside its picture, then the dishes.
function DesktopPage() {
  return (
    <span className="flex h-full flex-col bg-white dark:bg-slate-900">
      <span className="flex items-center gap-[1.4em] border-b border-slate-100 px-[1.6em] py-[0.9em] dark:border-slate-800">
        <Logo />
        <span className="ml-auto flex items-center gap-[1.2em]">
          {NAV.map((page) => (
            <MockText
              key={page}
              text={page}
              className="text-[0.85em] leading-none text-slate-600 dark:text-slate-300"
            />
          ))}
        </span>
        <span className="rounded-full bg-cyan-700 px-[0.9em] py-[0.45em] text-[0.8em] leading-none font-semibold text-white dark:bg-cyan-400 dark:text-slate-950">
          <MockText text="Order Ahead" />
        </span>
      </span>
      <span className="grid grid-cols-[1fr_1fr] items-center gap-[1.6em] px-[1.6em] pt-[2.6em] pb-[1.6em]">
        <span className="flex flex-col gap-[0.8em]">
          <Selected>
            <MockText
              text="Bread baked by the water"
              className="block text-[2em] leading-[1.05] font-bold tracking-tight text-slate-900 dark:text-white"
            />
          </Selected>
          <span className="flex flex-col gap-[0.4em]">
            <span className="h-[0.45em] w-full rounded-full bg-slate-200 dark:bg-slate-700" />
            <span className="h-[0.45em] w-3/4 rounded-full bg-slate-200 dark:bg-slate-700" />
          </span>
          <span className="w-fit rounded-full border border-cyan-700 px-[0.9em] py-[0.45em] text-[0.8em] leading-none font-semibold text-cyan-800 dark:border-cyan-400 dark:text-cyan-300">
            <MockText text="See the Menu" />
          </span>
        </span>
        <Harbour className="h-[10.5em] rounded-[0.6em]" />
      </span>
      <span className="grid grid-cols-3 gap-[0.9em] px-[1.6em]">
        {DISHES.map((dish) => (
          <Dish key={dish} name={dish} />
        ))}
      </span>
      {/* The order band, in the site's deep cyan, where the page runs off the canvas. */}
      <span className="mx-[1.6em] mt-[1.2em] flex items-center justify-between gap-[1em] rounded-[0.6em] bg-cyan-800 px-[1.4em] py-[1.1em] dark:bg-cyan-900">
        <span className="flex flex-col gap-[0.45em]">
          <MockText
            text="Order for Saturday"
            className="text-[1.1em] leading-none font-bold text-white"
          />
          <span className="h-[0.4em] w-[12em] rounded-full bg-white/40" />
        </span>
        <span className="rounded-full bg-white px-[0.9em] py-[0.45em] text-[0.8em] leading-none font-semibold text-cyan-900">
          <MockText text="Order Ahead" />
        </span>
      </span>
    </span>
  );
}

// The same page at Phone: the nav folded into a menu button, and every section stacked.
function PhonePage() {
  return (
    <span className="flex h-full flex-col bg-white dark:bg-slate-900">
      <span className="flex items-center justify-between px-[0.9em] pt-[1.6em] pb-[0.7em]">
        <Logo size={0.85} />
        <span className="flex flex-col gap-[0.22em]">
          <span className="h-[0.15em] w-[1em] rounded-full bg-slate-700 dark:bg-slate-300" />
          <span className="h-[0.15em] w-[1em] rounded-full bg-slate-700 dark:bg-slate-300" />
          <span className="h-[0.15em] w-[1em] rounded-full bg-slate-700 dark:bg-slate-300" />
        </span>
      </span>
      <Harbour className="mx-[0.9em] h-[6.5em] rounded-[0.5em]" />
      <span className="flex flex-col gap-[0.6em] px-[0.9em] pt-[0.9em]">
        <MockText
          text="Bread baked by the water"
          className="block text-[1.35em] leading-[1.05] font-bold tracking-tight text-slate-900 dark:text-white"
        />
        <span className="h-[0.4em] w-full rounded-full bg-slate-200 dark:bg-slate-700" />
        <span className="rounded-full bg-cyan-700 py-[0.5em] text-center text-[0.75em] leading-none font-semibold text-white dark:bg-cyan-400 dark:text-slate-950">
          <MockText text="Order Ahead" />
        </span>
      </span>
      <span className="flex flex-col gap-[0.6em] px-[0.9em] pt-[0.9em]">
        {DISHES.slice(0, 2).map((dish) => (
          <Dish key={dish} name={dish} />
        ))}
      </span>
    </span>
  );
}

export function SiteScene() {
  return (
    <BrowserWindow address={workAddress('livesites.app', 'design', NAME)} label={LABEL}>
      <div style={SCREEN} className="relative">
        {/* livesites's bar: the site's name, who is here, and Publish. */}
        <div className="flex h-[3.6em] items-center gap-[0.8em] border-b border-slate-200 bg-white px-[1.4em] dark:border-slate-800 dark:bg-slate-900">
          <BrandMark app="livesites" className="size-[2em] shrink-0" />
          <span className="flex min-w-0 flex-col leading-tight">
            <MockText
              text={NAME}
              className="truncate text-[1.25em] font-semibold text-slate-900 dark:text-white"
            />
            <span className="flex items-center gap-[0.35em] text-[0.95em] text-slate-500 dark:text-slate-400">
              <span className="size-[0.55em] rounded-full bg-emerald-500" />
              <MockText text="Shared · 2 here" />
            </span>
          </span>
          <span className="ml-auto flex items-center">
            {PEOPLE.map((p, i) => (
              <span
                key={p.initials}
                className={`flex size-[2.4em] items-center justify-center rounded-full text-[0.9em] font-semibold text-white ring-[0.2em] ring-white dark:ring-slate-900 ${i ? '-ml-[0.5em]' : ''}`}
                style={{ backgroundColor: p.colour }}
              >
                <MockText text={p.initials} className="text-optical-centre" />
              </span>
            ))}
          </span>
          <span className="flex h-[2.6em] items-center rounded-[0.7em] bg-cyan-800 px-[1em] text-[1.05em] font-semibold text-white shadow-sm">
            <MockText text="Publish" />
          </span>
        </div>

        {/* The canvas: the home page at each breakpoint, side by side. */}
        <div className="relative flex aspect-[64/33] items-start gap-[2.6em] overflow-hidden bg-slate-100 bg-[radial-gradient(rgb(148_163_184/0.35)_0.08em,transparent_0.09em)] [background-size:1.6em_1.6em] px-[2.4em] pt-[2em] dark:bg-slate-950 dark:bg-[radial-gradient(rgb(71_85_105/0.5)_0.08em,transparent_0.09em)]">
          <span className="flex w-[40em] shrink-0 flex-col">
            <Breakpoint name="Desktop" width="1280" />
            <span className="h-[32em] overflow-hidden rounded-[0.6em] shadow-[0_1px_3px_rgb(15_23_42/0.08),0_8px_24px_-8px_rgb(15_23_42/0.14)] ring-1 ring-slate-900/5 dark:ring-white/10">
              <DesktopPage />
            </span>
          </span>
          <span className="flex w-[14.5em] shrink-0 flex-col">
            <Breakpoint name="Phone" width="390" />
            <span className="h-[32em] overflow-hidden rounded-[1.8em] border-[0.45em] border-slate-800 shadow-[0_8px_24px_-8px_rgb(15_23_42/0.25)] dark:border-slate-600">
              <PhonePage />
            </span>
          </span>
          <Kai style={{ left: '22%', top: '37%' }} />
        </div>
      </div>
    </BrowserWindow>
  );
}
