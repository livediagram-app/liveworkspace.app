import type { ReactNode, CSSProperties } from 'react';
import * as I from '../src/packages/explorer/src/ui/icons';
import * as L from '../src/packages/explorer/src/ui/library-icons';
import { Button, CountBadge, TextInput, Select } from '../src/packages/ui/src/index';
import { PictureDisc } from '../src/packages/ui/src/optical/PictureDisc';
import { ProBadge } from '../src/packages/subscription-ui/src/ProBadge';
import { BrandGlyph, WorkspaceWordmark, WorkspaceMark } from '../src/packages/brand/src/index';
import { avatarFill } from '../src/packages/account-menu/src/initials';
import { GoogleDriveLogo } from '../src/packages/explorer/src/drive/DriveSyncPill';
import { DriveCloud } from '../src/packages/explorer/src/drive/DriveMarkView';
import { RolePill } from '../src/packages/explorer/src/teams/RolePill';
import { DogEarThumb } from '../src/packages/explorer/src/explorer/rows';
import { siteOf } from '../src/packages/explorer/src/words';
export { I, L, Button, CountBadge, TextInput, Select, PictureDisc, ProBadge, BrandGlyph, GoogleDriveLogo, DriveCloud, RolePill, DogEarThumb, siteOf };

export type Size = 'p' | 't' | 'd' | 'w';
export type Who = 'admin' | 'member' | 'guest';
export type Plan = 'free' | 'pro';
export const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(' ');
export const MUTED = 'text-slate-500 dark:text-slate-400';
export const H = 'm-0 text-[15px] font-semibold text-slate-900 dark:text-slate-100';
export const TXT = 'm-0 text-[13px] leading-normal text-slate-600 dark:text-slate-300 text-pretty';
export const NOOP = () => {};

/* ---------- The shared look ---------- */
/** Do More With Pro's own ground, its fuchsia glow swapped for the gradient's own indigo. */
export function Offer({ children, className = '', as: T = 'section', grid = true, ...rest }: any) {
  return (
    <T {...rest} className={cx('relative isolate overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 via-brand-700 to-indigo-800 text-white shadow-[0_18px_40px_-18px_color-mix(in_srgb,var(--color-brand-700)_70%,transparent)] ring-1 ring-white/10', className)}>
      <span aria-hidden className="pointer-events-none absolute -right-20 -top-24 -z-10 size-64 rounded-full bg-indigo-400/30 blur-3xl" />
      <span aria-hidden className="pointer-events-none absolute -bottom-28 -left-16 -z-10 size-64 rounded-full bg-sky-400/20 blur-3xl" />
      {grid ? <GridLines dark /> : null}
      {children}
    </T>
  );
}
export function GridLines({ dark = false }: { dark?: boolean }) {
  return dark ? (
    <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-[0.08] [background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_70%)]" />
  ) : (
    <span aria-hidden className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] dark:opacity-[0.07] [background-image:linear-gradient(#312e81_1px,transparent_1px),linear-gradient(90deg,#312e81_1px,transparent_1px)] dark:[background-image:linear-gradient(white_1px,transparent_1px),linear-gradient(90deg,white_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_62%)]" />
  );
}
/** The same card once it is settled: paper, the same corner, grid and tiles. */
export function Calm({ children, className = '', as: T = 'section', ...rest }: any) {
  return (
    <T {...rest} className={cx('relative isolate overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800', className)}>
      <span aria-hidden className="pointer-events-none absolute -right-16 -top-20 -z-10 size-48 rounded-full bg-indigo-200/35 blur-3xl dark:bg-indigo-400/10" />
      <GridLines />
      {children}
    </T>
  );
}
export function Tile({ children, tone = 'calm', size = 32, className = '' }: { children: ReactNode; tone?: 'calm' | 'glass' | 'white' | 'quiet' | 'good' | 'warn'; size?: number; className?: string }) {
  const T = {
    calm: 'bg-indigo-50 text-indigo-700 ring-indigo-100 dark:bg-indigo-400/15 dark:text-indigo-200 dark:ring-indigo-400/25',
    glass: 'bg-white/15 text-white ring-white/20',
    white: 'bg-white ring-slate-200/80 shadow-sm dark:ring-white/10',
    quiet: 'bg-slate-100 text-slate-500 ring-slate-200 dark:bg-slate-700/70 dark:text-slate-300 dark:ring-slate-600',
    good: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-400/10 dark:text-emerald-300 dark:ring-emerald-400/25',
    warn: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-200 dark:ring-amber-400/25',
  }[tone];
  return <span aria-hidden style={{ width: size, height: size }} className={cx('inline-flex shrink-0 items-center justify-center rounded-lg ring-1', size >= 40 ? '[&_svg]:size-5 rounded-xl' : '[&_svg]:size-4', T, className)}>{children}</span>;
}
export const DriveTile = ({ size = 32, dim = false }: { size?: number; dim?: boolean }) => (
  <Tile tone="white" size={size}><GoogleDriveLogo className={dim ? 'opacity-90' : ''} /></Tile>
);
export const ProPill = () => (
  <span className="inline-flex h-6 shrink-0 items-center gap-1 rounded-full bg-slate-900/15 px-2.5 text-[11px] font-semibold uppercase tracking-wider ring-1 ring-white/25">
    <I.SparkleIcon /><span className="text-optical-centre">Pro</span>
  </span>
);
export const WhiteButton = ({ children, className = '', h = 'h-9', ...r }: any) => (
  <button type="button" {...r} className={cx('inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-4 text-[13px] font-semibold text-brand-800 shadow-sm transition hover:bg-brand-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white dark:text-slate-900', h, className)}><span className="text-optical-line">{children}</span></button>
);
export const GlassButton = ({ children, className = '', h = 'h-9', ...r }: any) => (
  <button type="button" {...r} className={cx('inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-white/10 px-4 text-[13px] font-semibold text-white ring-1 ring-white/30 transition hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white', h, className)}><span className="text-optical-line">{children}</span></button>
);
/** The product's own buttons at 36px (44px on a phone). */
export const Btn = ({ kind = 'secondary', phone = false, full = false, busy = false, icon, children, className = '', ...r }: any) => (
  <Button variant={kind} size="sm" busy={busy} {...r} className={cx('whitespace-nowrap', phone ? 'h-11' : 'h-9', full && 'w-full', className)}>{icon}{children}</Button>
);
export const Spin = ({ size = 14 }: { size?: number }) => (
  <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="motion-safe:animate-spin"><circle cx="12" cy="12" r="9" opacity=".25" /><path d="M21 12a9 9 0 0 0-9-9" /></svg>
);
export const TextAction = ({ children, tone = 'plain', disabled = false, phone = false }: any) => (
  <button type="button" disabled={disabled} className={cx('relative cursor-pointer rounded text-[13px] font-medium underline-offset-2 hover:underline disabled:opacity-50', phone && 'min-h-11', tone === 'rose' ? 'text-rose-700 dark:text-rose-300' : 'text-slate-700 dark:text-slate-200')}>{children}</button>
);
export const Dot = ({ on, children }: any) => (
  <span className={cx('inline-flex items-center gap-1.5 text-xs font-semibold', on ? 'text-emerald-800 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300')}>
    <span aria-hidden className={cx('size-[7px] rounded-full', on ? 'bg-emerald-500' : 'bg-slate-300 dark:bg-slate-600')} />{children}
  </span>
);
export const Meta = ({ icon, children, glass = false }: any) => (
  <span className={cx('inline-flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full px-2 text-[11.5px] font-medium ring-1 [&_svg]:size-3', glass ? 'bg-white/10 text-white ring-white/20' : 'bg-slate-50 text-slate-700 ring-slate-200 dark:bg-slate-700/60 dark:text-slate-200 dark:ring-slate-600')}>{icon}<span className="text-optical-line">{children}</span></span>
);

/* ---------- People ---------- */
export type P = { n: string; e: string; r: 'admin' | 'member'; a: string; you?: boolean };
export const PEOPLE_FREE: P[] = [
  { n: 'Mara Quill', e: 'mara@example.com', r: 'admin', a: '4 Nov 2026', you: true },
  { n: 'Edda Vale', e: 'edda@example.com', r: 'admin', a: '6 Nov 2026' },
  { n: 'Tobias Renn', e: 'tobias@example.com', r: 'member', a: '18 Nov 2026' },
];
export const WAIT_FREE = [{ e: 'sol.hart@example.com', line: 'Member · invited by you 2 days ago' }];
export const PEOPLE_PRO: P[] = [
  ...PEOPLE_FREE,
  { n: 'Jonah Pell', e: 'jonah@example.com', r: 'member', a: '2 Dec 2026' },
  { n: 'Kit Arden', e: 'kit@example.com', r: 'member', a: '3 Dec 2026' },
  { n: 'Noor Lacey', e: 'noor@example.com', r: 'member', a: '9 Dec 2026' },
  { n: 'Petra Moss', e: 'petra@example.com', r: 'member', a: '9 Dec 2026' },
  { n: 'Cass Tolland', e: 'cass@example.com', r: 'member', a: '14 Dec 2026' },
];
export const WAIT_PRO = [{ e: 'sol.hart@example.com', line: 'Member · invited by you 2 days ago' }];
const initials = (n: string) => n.split(' ').map((w) => w[0]).slice(0, 2).join('');
export const Face = ({ n, size = 36, className = '', style }: { n: string; size?: number; className?: string; style?: CSSProperties }) => (
  <span aria-hidden className={cx('inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white', className)} style={{ width: size, height: size, fontSize: Math.round(size * 0.36), backgroundColor: avatarFill(n), ...style }}><span className="text-optical-centre">{initials(n)}</span></span>
);

/* ---------- Illustration: files into one Drive folder ---------- */
const APPS3 = ['livediagram', 'liveplanner', 'livedocuments'] as const;
export function Flow({ ground = 'paper', state = 'flow', scale = 1 }: { ground?: 'paper' | 'dark'; state?: 'flow' | 'still' | 'done' | 'stopped'; scale?: number }) {
  const line = ground === 'dark' ? 'text-white/70' : state === 'stopped' ? 'text-amber-500' : 'text-indigo-400 dark:text-indigo-300';
  return (
    <div aria-hidden className="flex items-center justify-center" style={{ height: 76 * scale, gap: 10 * scale }}>
      <span className="relative shrink-0" style={{ width: 92 * scale, height: 60 * scale }}>
        {APPS3.map((a, i) => (
          <span key={a} className="absolute flex flex-col gap-1 rounded-lg bg-white p-1.5 shadow-md ring-1 ring-slate-900/10" style={{ width: 40 * scale, height: 50 * scale, left: i * 25 * scale, top: [6, 0, 7][i]! * scale, transform: `rotate(${[-7, 0, 7][i]}deg)`, zIndex: i === 1 ? 2 : 1 }}>
            <span style={{ color: siteOf(a).accent, width: 15 * scale, height: 15 * scale }}><BrandGlyph className="size-full" /></span>
            <span className="h-[3px] w-full rounded bg-slate-200" /><span className="h-[3px] w-2/3 rounded bg-slate-200" /><span className="h-[3px] w-4/5 rounded bg-slate-200" />
          </span>
        ))}
      </span>
      <svg width={46 * scale} height={20 * scale} viewBox="0 0 46 20" fill="none" className={line}>
        {state === 'stopped' ? <><path d="M2 10H16M30 10H44" stroke="currentColor" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" /><path d="M20 5v10M26 5v10" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></> : <><path d="M2 10H40" stroke="currentColor" strokeWidth="2" strokeDasharray="1 5" strokeLinecap="round" /><path d="m36 4 7 6-7 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></>}
      </svg>
      <span className="relative shrink-0" style={{ width: 74 * scale, height: 60 * scale }}>
        <svg viewBox="0 0 74 60" className="absolute inset-0 size-full drop-shadow-md"><path d="M2 10a6 6 0 0 1 6-6h17l7 7h34a6 6 0 0 1 6 6v33a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6Z" fill={ground === 'dark' ? '#e0e7ff' : '#c7d2fe'} /><path d="M2 21h70v29a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6Z" fill="#fff" /><path d="M2 21h70v29a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6Z" fill="none" stroke="#0f172a" strokeOpacity=".08" /></svg>
        <span className="absolute inset-x-0 flex justify-center" style={{ top: 26 * scale }}><GoogleDriveLogo className="[width:1.6em]" /></span>
      </span>
    </div>
  );
}
/** Counted things, one mark each. */
export function Ticks({ n, lit, ghost = 'line', h = 8, litClass = 'bg-indigo-500 dark:bg-indigo-400', gap = 3 }: { n: number; lit: number; ghost?: string; h?: number; litClass?: string; gap?: number }) {
  return <span aria-hidden className="flex w-full" style={{ gap }}>{Array.from({ length: n }, (_, i) => <span key={i} style={{ height: h }} className={cx('min-w-0 flex-1 rounded-full', i < lit ? litClass : ghost === 'glass' ? 'bg-white/20' : 'bg-slate-200 dark:bg-slate-600')} />)}</span>;
}

/* ---------- The page around it (as it is today) ---------- */
function SideRow({ icon, tone, label, on = false, badge, depth = 0, open }: any) {
  const T: any = { sky: 'bg-sky-100 text-sky-700 dark:bg-sky-400/15 dark:text-sky-300', violet: 'bg-violet-100 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300', emerald: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300', indigo: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300' };
  return (
    <div className={cx('flex items-center gap-1 rounded-xl border px-1', on ? 'border-brand-200 bg-white shadow-[0_6px_18px_-8px_color-mix(in_srgb,var(--color-brand-600)_35%,transparent)] dark:border-transparent dark:bg-transparent dark:bg-gradient-to-r dark:from-brand-400/[0.18] dark:to-brand-400/[0.04] dark:shadow-none dark:ring-1 dark:ring-inset dark:ring-brand-400/35' : 'border-transparent')} style={{ paddingLeft: depth * 16 + 4 }}>
      <span aria-hidden className="flex size-5 shrink-0 items-center justify-center text-slate-400">{open !== undefined ? <I.TreeChevronIcon open={open} /> : null}</span>
      <span className={cx('flex min-w-0 flex-1 items-center gap-2.5 py-1.5 text-sm leading-5', on ? 'font-semibold text-brand-900 dark:text-white' : 'font-medium text-slate-700 dark:text-slate-200')}>
        {tone ? <span className={cx('grid size-6 shrink-0 place-items-center rounded-lg [&>svg]:size-4', on ? 'bg-brand-700 text-white dark:bg-brand-600' : T[tone])}>{icon}</span> : <span className="shrink-0 text-slate-400">{icon}</span>}
        <span className="min-w-0 flex-1 truncate">{label}</span>
        {badge ? <CountBadge className="mr-1">{badge}</CountBadge> : null}
      </span>
    </div>
  );
}
const SideHead = ({ children, first = false }: any) => <h2 className={cx('m-0 pb-2 pl-2.5 text-[11px] font-semibold uppercase leading-4 tracking-[0.1em]', MUTED, !first && 'mt-6 pt-1')}>{children}</h2>;
function Sidebar({ who }: { who: Who }) {
  return (
    <aside aria-label="Sections" className="w-64 shrink-0 px-1 py-1">
      <SideHead first>Overview</SideHead>
      <SideRow icon={<I.HomeIcon />} tone="sky" label="Home" />
      {who === 'guest' ? null : <SideRow icon={<I.InboxIcon />} tone="violet" label="Inbox" badge={3} />}
      <SideRow icon={<I.ShareIcon />} tone="emerald" label="Shared With Me" />
      <SideHead>Spaces</SideHead>
      {who === 'guest' ? <SideRow icon={<I.MyWorkIcon />} tone="sky" label="My Work" on /> : (
        <><SideRow icon={<I.MyWorkIcon />} tone="sky" label="Mara’s Space" open={false} />
          <SideHead>Fern and Field</SideHead>
          <SideRow icon={<I.TeamIcon />} tone="indigo" label="Harbour Studio" on open={false} />
          <SideRow icon={<I.TeamIcon />} tone="indigo" label="Orchard" /></>
      )}
      <SideHead>More</SideHead>
      <SideRow icon={<I.ClockIcon />} label="Recent" />
      <SideRow icon={<I.ArchiveIcon />} label="Archived" />
    </aside>
  );
}
function Top({ size, who, title }: { size: Size; who: Who; title: string }) {
  const p = size === 'p';
  const menu = (t: string) => <span className="inline-flex h-9 items-center gap-1 px-2 text-sm font-medium text-slate-600 dark:text-slate-300">{t}<I.ChevronDownIcon size={14} className="text-slate-400" /></span>;
  return (
    <div>
      <header className="flex h-16 items-center gap-3 border-b border-slate-200/70 bg-white px-4 sm:px-6 dark:border-slate-800/70 dark:bg-slate-950">
        {p ? <span className="size-7"><WorkspaceMark className="size-7" /></span> : <WorkspaceWordmark />}
        <div className="flex min-w-0 flex-1 justify-center">
          {size === 'd' || size === 'w' ? <div className="flex h-9 w-[22rem] items-center gap-1.5 rounded-lg border border-slate-300 bg-white pl-2.5 text-sm text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400"><I.SearchIcon size={14} />Search your work</div> : <span className="ml-auto flex size-9 items-center justify-center rounded-lg border border-slate-300 text-slate-500 dark:border-slate-600 dark:text-slate-400"><I.SearchIcon size={14} /></span>}
        </div>
        {p ? null : <>{menu('Product')}{menu('Support')}</>}
        <span className="flex size-8 items-center justify-center rounded-full bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"><WorkspaceMark className="size-5" /></span>
        {who === 'guest' ? <span className="inline-flex h-9 items-center whitespace-nowrap rounded-lg border border-slate-200 px-3 text-sm font-medium text-slate-700 dark:border-slate-700 dark:text-slate-200">Sign In</span> : <Face n="Mara Quill" size={32} />}
      </header>
      {p ? <div className="flex h-12 items-center gap-3 border-b border-slate-200/70 bg-white px-4 text-[15px] font-semibold text-slate-900 dark:border-slate-800/70 dark:bg-slate-950 dark:text-slate-100"><span className="text-slate-500"><I.HamburgerIcon /></span><span className="flex-1">{title}</span><I.ChevronRightIcon size={14} className="text-slate-400" /></div> : null}
    </div>
  );
}
const Foot = () => (
  <div className="flex h-12 shrink-0 items-center justify-end gap-4 border-t border-slate-200 bg-white px-5 text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"><I.SearchIcon size={14} /><I.SettingsGlyphIcon size={16} /><I.CommentIcon size={15} /></div>
);
const Tab = ({ label, on = false, count, size }: any) => (
  <span className={cx('-mb-px inline-flex h-11 shrink-0 items-center gap-2 border-b-2 text-sm font-semibold', size === 'p' ? 'px-2 gap-1.5' : 'px-3', on ? 'border-brand-600 text-slate-900 dark:border-brand-400 dark:text-white' : cx('border-transparent', MUTED))}>{label}{count !== undefined ? <span className={cx('min-w-[1.625rem] rounded-full px-1.5 py-px text-center text-[11px] tabular-nums', on ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300')}>{count}</span> : null}</span>
);
export function Page({ size, dark = false, who = 'admin', plan = 'free', tab, w, h, synced = false, people, children }: { size: Size; dark?: boolean; who?: Who; plan?: Plan; tab: 'people' | 'trash'; w: number; h: number; synced?: boolean; people: number; children: ReactNode }) {
  const guest = who === 'guest', p = size === 'p';
  const name = guest ? 'My Work' : 'Harbour Studio';
  const stack = plan === 'pro' ? PEOPLE_PRO : PEOPLE_FREE;
  const tabs = p ? (tab === 'people' ? ['Trash', 'People', 'Usage', ...(who === 'admin' ? ['Audit Log'] : [])] : ['Dashboard', 'Assets', 'Trash', 'People', 'Usage']) : size === 't' && !guest ? ['Assets', 'Trash', 'People', 'Usage', ...(who === 'admin' ? ['Audit Log'] : [])] : ['Files', 'Dashboard', 'Assets', 'Trash', 'People', 'Usage', ...(who === 'admin' ? ['Audit Log'] : [])];
  return (
    <div data-explorer-app="" className={cx('font-sans antialiased', dark && 'dark')} style={{ width: w, height: h, overflow: 'hidden', lineHeight: 1.5 }}>
      <div className="flex h-full flex-col bg-slate-50 dark:bg-slate-950">
        <Top size={size} who={who} title={name} />
        <main className={cx('flex w-full flex-1 gap-8', p ? 'px-4 pt-6 pb-12' : 'px-6 pt-8 pb-16')}>
          {p ? null : <Sidebar who={who} />}
          <section className="min-w-0 flex-1">
            <div className="flex flex-col gap-5">
              <header className={cx('flex gap-4', p && !guest && who === 'admin' ? 'flex-col' : 'items-center justify-between', size === 't' && !guest && 'flex-wrap')}>
                <div className="flex min-w-0 items-center gap-4">
                  {guest ? <span className={cx('inline-flex shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-700 ring-1 ring-sky-200 dark:bg-sky-400/10 dark:text-sky-300 dark:ring-sky-400/25 [&_svg]:size-7', p ? 'size-12' : 'size-14')}><I.MyWorkIcon /></span> : <span className={cx('inline-flex shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-brand-700 font-bold text-white shadow-sm', p ? 'size-12 text-lg' : 'size-14 text-xl')}><span className="text-optical-centre">HS</span></span>}
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                      <h1 className="m-0 text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">{name}</h1>
                      {guest ? null : plan === 'free' ? <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:ring-slate-600">Free Plan</span> : <ProBadge form="solid" size="md" tooltip={false} />}
                      {synced ? <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 ring-1 ring-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:ring-slate-600"><GoogleDriveLogo className="size-3" />Sync Enabled</span> : null}
                    </div>
                    <p className={cx('m-0 text-[13px]', MUTED)}>{guest ? 'Everything you make, kept as a guest.' : `Fern and Field · ${plan === 'free' ? '3 members · 1 invited' : '8 members · 1 invited'}${who === 'admin' ? ' · You’re an admin' : ''}`}</p>
                  </div>
                </div>
                {guest ? null : who === 'admin' ? (
                  <div className="flex shrink-0 items-center gap-2">
                    {p ? null : <span className="mr-1 flex">{stack.slice(0, 4).map((m, i) => <Face key={m.n} n={m.n} size={30} className={cx('ring-2 ring-white dark:ring-slate-900', i && '-ml-1.5')} />)}{stack.length > 4 ? <span className="-ml-1.5 inline-flex size-[30px] items-center justify-center rounded-full bg-slate-200 text-[11px] font-semibold text-slate-700 ring-2 ring-white dark:bg-slate-700 dark:text-slate-200 dark:ring-slate-900">+{stack.length - 4}</span> : null}</span>}
                    <span className={cx('inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-semibold text-slate-800 shadow-sm dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100', p && 'h-11 flex-1')}><I.LinkIcon />Copy Link</span>
                    <span className={cx('inline-flex h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-brand-700 px-3.5 text-[13px] font-semibold text-white shadow-sm dark:bg-brand-600', p && 'h-11 flex-1')}><I.PlusIcon />Invite People</span>
                    <span className="inline-flex size-9 items-center justify-center text-slate-500"><I.EllipsisIcon /></span>
                  </div>
                ) : <span className="inline-flex size-9 items-center justify-center text-slate-500"><I.EllipsisIcon /></span>}
              </header>
              <div className="flex min-w-0 overflow-hidden border-b border-slate-200 dark:border-slate-700">
                {tabs.map((t) => <Tab key={t} size={size} label={t} on={t.toLowerCase() === tab} count={t === 'Files' ? 24 : t === 'People' && !guest ? people : undefined} />)}
                {tab === 'trash' && !p && size !== 't' ? <span className="ml-auto flex items-center gap-2 pr-1 text-slate-500 dark:text-slate-400"><span className="inline-flex rounded-lg bg-slate-100 p-0.5 dark:bg-slate-800"><span className="flex size-7 items-center justify-center"><I.GridViewIcon /></span><span className="flex size-7 items-center justify-center rounded-md bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white"><I.ListViewIcon /></span></span><I.HelpMarkIcon /></span> : null}
              </div>
              {children}
            </div>
          </section>
        </main>
        {p ? null : <Foot />}
      </div>
    </div>
  );
}

/* ---------- Invite by Email and the list (as they are today) ---------- */
export const Places = ({ used = 4 }: { used?: number }) => <p className={cx('m-0 text-[13px]', MUTED)}>{used} of 5 places used on Free, invitations included.</p>;
export function Composer({ size, bare = false }: { size: Size; bare?: boolean }) {
  const p = size === 'p';
  return (
    <form className={bare ? 'flex min-w-0 flex-col gap-3' : 'flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800'}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <label className={bare ? H : 'text-sm font-semibold text-slate-900 dark:text-slate-100'} htmlFor={`inv-${size}`}>Invite by Email</label>
        <span className={cx('text-xs', MUTED)}>Paste several addresses at once</span>
      </div>
      <div className="flex flex-wrap gap-2">
        <input id={`inv-${size}`} readOnly placeholder="name@example.com" className={cx('h-11 min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-400', p ? 'w-full' : 'flex-[1_1_12rem]')} />
        <Select aria-label="Role for the invitation" defaultValue="member" className={p ? 'flex-1' : 'shrink-0'} selectClassName="h-11 text-sm"><option value="member">Member</option></Select>
        <Button size="md" className={cx('h-11', p && 'flex-1')} disabled>Send Invite</Button>
      </div>
    </form>
  );
}
export function People({ size, plan, who = 'admin', cols = 1 }: { size: Size; plan: Plan; who?: Who; cols?: number }) {
  const p = size === 'p', guest = who === 'guest', admin = who !== 'member';
  const list: P[] = guest ? [{ n: 'You', e: '', r: 'admin', a: '' }] : plan === 'pro' ? PEOPLE_PRO : PEOPLE_FREE;
  const wait = guest ? [] : plan === 'pro' ? WAIT_PRO : WAIT_FREE;
  const n = { Everyone: list.length + wait.length, Admins: list.filter((m) => m.r === 'admin').length, Members: list.filter((m) => m.r === 'member').length, ...(wait.length ? { Pending: wait.length } : {}) };
  const grid = size === 't' ? 'grid-cols-[minmax(0,1fr)_5.75rem_5.5rem_1.5rem] gap-2' : 'grid-cols-[minmax(0,1fr)_7.5rem_6.25rem_2.25rem] gap-3';
  const rule = 'border-t border-l border-slate-100 dark:border-slate-700/60';
  const meN = who === 'member' ? 'Tobias Renn' : 'Mara Quill';
  return (
    <section aria-label="People" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5">
        <div className="flex gap-1">{Object.entries(n).map(([k, v], i) => <span key={k} className={cx('inline-flex h-8 items-center gap-1.5 rounded-lg text-[13px] font-medium', p ? 'px-2' : 'px-2.5', i === 0 ? 'bg-slate-100 text-slate-900 dark:bg-slate-700 dark:text-white' : 'text-slate-600 dark:text-slate-300')}>{k}<span className={cx('text-xs tabular-nums', MUTED)}>{v}</span></span>)}</div>
        <span className={cx('flex h-8 items-center gap-2 rounded-lg border border-slate-200 bg-white px-2.5 text-[13px] text-slate-500 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-400', p || size === 't' ? 'w-full' : 'w-56')}><I.SearchIcon size={14} />Find a person</span>
      </div>
      {p ? null : <div aria-hidden className={cx('grid bg-slate-50 text-xs font-semibold text-slate-500 dark:bg-slate-900/40 dark:text-slate-400')} style={{ gridTemplateColumns: `repeat(${cols},minmax(0,1fr))` }}>{Array.from({ length: cols }, (_, i) => <div key={i} className={cx('grid px-4 py-2.5', rule, grid)}><span>Name</span><span>Role</span><span>Added</span><span /></div>)}</div>}
      <ul className="m-0 -ml-px grid list-none p-0" style={{ gridTemplateColumns: `repeat(${cols},minmax(0,1fr))` }}>
        {list.map((m) => { const me = m.n === meN || guest; return (
          <li key={m.n} className={cx('items-center py-3 pl-4', rule, p ? 'flex gap-3 pr-2' : cx('grid pr-4', grid))}>
            <span className="flex min-w-0 flex-1 items-center gap-3">
              <Face n={guest ? 'Y O' : m.n} />
              <span className="flex min-w-0 flex-col gap-0.5"><span className="flex items-center gap-1.5"><span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{m.n}</span>{me && !guest ? <span className="rounded-full bg-slate-100 px-1.5 text-[10px] font-medium text-slate-600 ring-1 ring-slate-200 dark:bg-slate-700 dark:text-slate-300 dark:ring-slate-600">you</span> : null}</span>{m.e ? <span className={cx('truncate text-[13px]', MUTED)}>{m.e}</span> : null}</span>
            </span>
            <span className="flex items-center gap-1.5">{p || !admin || guest ? <><RolePill role={m.r} />{guest && !p ? <span className={cx('text-[11px]', MUTED)}>Only admin</span> : null}</> : <Select aria-label={`Role for ${m.n}`} defaultValue={m.r} selectClassName="h-8 text-[13px]"><option value={m.r}>{m.r === 'admin' ? 'Admin' : 'Member'}</option></Select>}</span>
            {p ? null : <span className="text-[13px] text-slate-600 dark:text-slate-300">{m.a}</span>}
            <span className="flex w-9 justify-end text-slate-500">{admin && !guest ? <I.EllipsisIcon /> : null}</span>
          </li>); })}
      </ul>
      {wait.length ? <div>
        <div className="flex items-baseline justify-between gap-3 border-t border-amber-200 bg-amber-50 px-4 py-2.5 dark:border-amber-500/20 dark:bg-amber-500/10"><h3 className="m-0 text-[13px] font-semibold text-amber-900 dark:text-amber-200">Waiting to Join</h3><span className="text-xs text-amber-800 dark:text-amber-300">Invitations close after 28 days</span></div>
        {wait.map((m) => <div key={m.e} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
          <span className={cx('flex min-w-0 flex-1 items-center gap-3', p && 'basis-full')}><span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-slate-300 text-slate-500 dark:border-slate-600 dark:text-slate-400"><I.MailIcon /></span><span className="flex min-w-0 flex-col gap-0.5"><span className="flex items-center gap-2"><span className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{m.e}</span><span className="rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 ring-1 ring-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:ring-amber-500/30">Invited</span></span><span className={cx('text-[13px]', MUTED)}>{who === 'member' ? 'Member · invited by Mara Quill 2 days ago' : m.line}</span></span></span>
          {admin ? <span className={cx('flex gap-1.5', p && 'pl-12')}><span className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-[13px] font-medium text-slate-800 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"><I.SendIcon size={14} className="text-slate-500" />Resend</span><span className="inline-flex h-8 items-center px-3 text-[13px] font-medium text-rose-700 dark:text-rose-300">Withdraw</span></span> : null}
        </div>)}
      </div> : null}
    </section>
  );
}
export const Leave = ({ who = 'admin' }: { who?: Who }) => <span className={cx('inline-flex h-9 w-fit items-center gap-2 px-1 text-[13px] font-medium', MUTED)}><I.LogOutIcon />Leave Team</span>;

/* ---------- Drive: every state the code has, and its own words ---------- */
export type DriveState = 'pro' | 'setup' | 'checking' | 'connecting' | 'cancelled' | 'stopped' | 'unread' | 'synced' | 'syncing' | 'copying' | 'fresh' | 'offline' | 'renaming' | 'pausedAdmin' | 'reconnectYou' | 'reconnectOther' | 'adminLeft' | 'pausedPlan' | 'memberOn' | 'memberPaused';
export const INTRO = 'Copy this space’s files and folders into one Google Drive folder. One admin connects it for everyone; nobody else needs Google.';
export type DM = { phase: 'pro' | 'setup' | 'unread' | 'on' | 'paused' | 'member'; status: string; warn?: boolean; good?: boolean; live?: boolean; text?: string; by?: string; buttons: { l: string; k?: 'primary' | 'secondary'; busy?: boolean; off?: boolean }[]; problem?: string; calm?: boolean; note?: string };
const ON = [{ l: 'Pause' }, { l: 'Rename Folder' }, { l: 'Disconnect' }];
export const DRIVE: Record<DriveState, DM> = {
  pro: { phase: 'pro', status: 'Pro', text: 'Copy this space’s files and folders into one Google Drive folder.', buttons: [{ l: 'Upgrade to Pro', k: 'primary' }] },
  setup: { phase: 'setup', status: 'Not connected', text: INTRO, buttons: [{ l: 'Connect Google Drive', k: 'primary' }] },
  checking: { phase: 'setup', status: 'Checking…', live: true, text: INTRO, buttons: [{ l: 'Connect Google Drive', k: 'primary', off: true }] },
  connecting: { phase: 'setup', status: 'Connecting…', live: true, text: INTRO, buttons: [{ l: 'Connect Google Drive', k: 'primary', busy: true }] },
  cancelled: { phase: 'setup', status: 'Not connected', text: INTRO, problem: 'Connection cancelled. Connect whenever you’re ready.', calm: true, buttons: [{ l: 'Connect Google Drive', k: 'primary' }] },
  stopped: { phase: 'setup', status: 'Not connected', note: 'Google Drive sync stopped because the person who connected it left this space. Their copy stays in their Google Drive. Connect yours to carry on.', buttons: [{ l: 'Connect Google Drive', k: 'primary' }] },
  unread: { phase: 'unread', status: 'Offline', warn: true, text: 'Couldn’t read this space’s Google Drive sync just now.', buttons: [{ l: 'Try Again' }] },
  synced: { phase: 'on', status: 'Last synced 2 min ago', good: true, by: 'Connected by you', buttons: ON },
  syncing: { phase: 'on', status: 'Syncing…', live: true, by: 'Connected by you', buttons: ON },
  copying: { phase: 'on', status: 'Copying 3 of 12…', live: true, by: 'Connected by you', buttons: ON },
  fresh: { phase: 'on', status: 'Not synced yet', by: 'Connected by you', buttons: ON },
  offline: { phase: 'on', status: 'Offline', warn: true, by: 'Connected by Edda Vale', problem: 'Can’t reach Google Drive. Trying again automatically.', buttons: ON },
  renaming: { phase: 'on', status: 'Last synced 2 min ago', good: true, by: 'Connected by you', buttons: [{ l: 'Save', k: 'primary' }, { l: 'Cancel' }] },
  pausedAdmin: { phase: 'paused', status: 'Paused', by: 'Connected by you', calm: true, problem: 'Syncing is paused. The folder and files already in Google Drive stay, and syncing picks up where it left off.', buttons: [{ l: 'Resume', k: 'primary' }, { l: 'Disconnect' }] },
  reconnectYou: { phase: 'paused', status: 'Paused', warn: true, by: 'Connected by you', problem: 'Syncing is paused. Google Drive needs reconnecting by you. Files already in Drive stay.', buttons: [{ l: 'Reconnect', k: 'primary' }, { l: 'Disconnect' }] },
  reconnectOther: { phase: 'paused', status: 'Paused', warn: true, by: 'Connected by Edda Vale', problem: 'Syncing is paused. Google Drive needs reconnecting by Edda Vale. Files already in Drive stay.', buttons: [{ l: 'Disconnect' }] },
  adminLeft: { phase: 'paused', status: 'Paused', warn: true, by: 'Connected by Edda Vale', problem: 'Syncing is paused. Edda Vale is no longer an admin of this space. Disconnect, then connect your own Google Drive to carry on.', buttons: [{ l: 'Disconnect' }] },
  pausedPlan: { phase: 'paused', status: 'Paused', warn: true, by: 'Connected by you', problem: 'Syncing is paused because this space is on Free. The folder and files already in Google Drive stay, and syncing picks up where it left off once it has Pro.', buttons: [{ l: 'Upgrade to Pro', k: 'primary' }, { l: 'Disconnect' }] },
  memberOn: { phase: 'member', status: 'On', good: true, text: 'Files in this space are copied to Edda Vale’s Google Drive.', buttons: [] },
  memberPaused: { phase: 'member', status: 'Paused', text: 'Files in this space are copied to Edda Vale’s Google Drive. Syncing is paused for now.', buttons: [] },
};
export const Status = ({ m, glass = false }: { m: DM; glass?: boolean }) => (
  <span aria-live="polite" className={cx('ml-auto inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium tabular-nums', glass ? 'text-white/85' : m.warn ? 'text-amber-800 dark:text-amber-200' : m.good ? 'text-emerald-700 dark:text-emerald-300' : m.live ? 'text-indigo-700 dark:text-indigo-300' : 'text-slate-600 dark:text-slate-300')}>
    {m.warn ? <I.TriangleAlertIcon size={13} /> : m.good ? <I.CircleCheckIcon size={13} /> : m.live ? <Spin size={12} /> : null}{m.status}
  </span>
);
export const FolderName = ({ id, phone = false, off = false, label = 'Folder name', value = 'Harbour Studio (liveworkspace)', hint = true }: any) => (
  <div className="flex flex-col gap-1.5">
    <label htmlFor={id} className="text-[13px] font-medium text-slate-700 dark:text-slate-200">{label}</label>
    <TextInput id={id} readOnly value={value} disabled={off} className={cx('dark:!border-slate-600', phone && 'h-11')} />
    {hint ? <p className={cx('m-0 text-xs leading-normal', MUTED)}>Made in your Google Drive. You can move it anywhere there afterwards.</p> : null}
  </div>
);

/* ---------- The plan: every state ---------- */
export type PlanState = 'free' | 'freeMember' | 'pro' | 'proOther' | 'proMember' | 'org' | 'late' | 'ending';
export type PM = { free?: boolean; seats: string; line: string; button?: string; notice?: { t: string; b: string; warn?: boolean; add?: boolean } };
export const PLAN: Record<PlanState, PM> = {
  free: { free: true, seats: '', line: 'Pro makes room for more people and raises the space’s limits.', button: 'Upgrade to Pro' },
  freeMember: { free: true, seats: '', line: 'Pro makes room for more people and raises the space’s limits.', button: 'Ask an Admin' },
  pro: { seats: '8 seats', line: 'Your card pays for this space.', button: 'Manage Billing' },
  proOther: { seats: '8 seats', line: 'Edda Vale’s card pays for this space.' },
  proMember: { seats: '8 seats', line: 'Edda Vale’s card pays for this space.' },
  org: { seats: '8 seats', line: 'Pro, paid by Fern and Field.' },
  late: { seats: '8 seats', line: 'Edda Vale’s card pays for this space.', notice: { warn: true, t: 'This Month’s Payment Didn’t Go Through', b: 'Pro stays on until 8 Jan 2027. Ask Edda Vale to update their card in Manage Billing.' } },
  ending: { seats: '8 seats', line: 'Edda Vale’s card pays for this space.', notice: { t: 'Pro Ends on 14 Jan 2027', b: 'Edda Vale cancelled it, so it won’t renew. Add a card to keep Pro: nothing is charged today, and the first payment is on 14 Jan 2027.', add: true } },
};
export const Notice = ({ n, phone }: { n: NonNullable<PM['notice']>; phone?: boolean }) => (
  <div role="status" className={cx('flex flex-col gap-2 rounded-xl p-3 text-[13px] leading-normal ring-1', n.warn ? 'bg-amber-50 text-amber-900 ring-amber-200 dark:bg-amber-400/10 dark:text-amber-100 dark:ring-amber-400/25' : 'bg-slate-50 text-slate-700 ring-slate-200 dark:bg-slate-700/50 dark:text-slate-200 dark:ring-slate-600')}>
    <b className="font-semibold">{n.t}</b><span className="text-pretty">{n.b}</span>{n.add ? <><Btn kind="primary" phone={phone} className="self-start">Add a Card</Btn><span className={cx('text-xs', MUTED)}>By continuing you agree to the Terms.</span></> : null}
  </div>
);

/* ---------- What each role may do: checked against the server ---------- */
export const BOTH = [
  { i: <I.PencilIcon />, t: 'See and edit its files' },
  { i: <I.ShareIcon />, t: 'Share a file with a link' },
  { i: <I.RestoreIcon />, t: 'Restore and delete from the Trash' },
];
export const ADMINS = [
  { i: <I.UserPlusIcon />, t: 'Invite and remove people' },
  { i: <I.ShieldIcon />, t: 'Change roles' },
  { i: <I.CloudIcon />, t: 'Connect Google Drive' },
];
export type LinkState = 'on' | 'copied' | 'off' | 'busy';
export const LINK = 'liveworkspace.app/join?token=Kd83-mfQz0aTrW';

/* ---------- Trash ---------- */
export const TRASH_ITEMS = [
  { app: 'liveplanner', t: 'Spring Launch Board', left: 1, d: '26 Dec' },
  { app: 'livediagram', t: 'Checkout Flow, First Draft', left: 3, d: '28 Dec' },
  { app: 'livedocuments', t: 'Supplier Notes', left: 5, d: '30 Dec' },
  { app: 'livediagram', t: 'Warehouse Map', left: 6, d: '31 Dec' },
] as const;
export const TRASH_PRO = [
  { app: 'liveplanner', t: 'Spring Launch Board', left: 5, d: '7 Dec' },
  { app: 'livediagram', t: 'Checkout Flow, First Draft', left: 14, d: '16 Dec' },
  { app: 'livedocuments', t: 'Supplier Notes', left: 22, d: '24 Dec' },
  { app: 'livediagram', t: 'Warehouse Map', left: 29, d: '31 Dec' },
] as const;
export const Thumb = ({ app }: { app: any }) => (
  <DogEarThumb app={app} className="h-9 w-12 opacity-60 grayscale"><svg viewBox="0 0 48 36" className="size-full text-slate-400" fill="currentColor">{app === 'liveplanner' ? <><rect x="6" y="8" width="10" height="20" rx="2" opacity=".4" /><rect x="19" y="8" width="10" height="14" rx="2" opacity=".6" /><rect x="32" y="14" width="10" height="9" rx="2" opacity=".4" /></> : app === 'livediagram' ? <><rect x="6" y="9" width="13" height="8" rx="2" opacity=".6" /><rect x="28" y="19" width="13" height="8" rx="2" opacity=".6" /><path d="M19 13h9v10" stroke="currentColor" fill="none" opacity=".7" /></> : <><rect x="10" y="8" width="18" height="3" rx="1" /><rect x="10" y="14" width="27" height="2" rx="1" opacity=".5" /><rect x="10" y="19" width="24" height="2" rx="1" opacity=".5" /><rect x="10" y="24" width="27" height="2" rx="1" opacity=".5" /></>}</svg></DogEarThumb>
);
export function TrashRow({ it, days, size, rule = true }: { it: any; days: number; size: Size; rule?: boolean }) {
  const soon = it.left <= (days === 7 ? 2 : 7), p = size === 'p';
  return (
    <li className={cx('flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3', rule && 'border-l border-t border-slate-100 dark:border-slate-700/60')}>
      <Thumb app={it.app} />
      <div className="min-w-[9rem] flex-1">
        <p className="m-0 flex min-w-0 items-center gap-1.5"><span className="size-3.5 shrink-0" style={{ color: siteOf(it.app).accent }}><BrandGlyph className="size-full" /></span><span className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{it.t}</span></p>
        <p className={cx('m-0 mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs', MUTED)}>
          <span className={cx('inline-flex items-center gap-2 font-medium tabular-nums', soon ? 'text-amber-800 dark:text-amber-200' : 'text-slate-600 dark:text-slate-300')}><span aria-hidden className="relative h-1.5 w-12 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"><span className={cx('absolute inset-y-0 left-0 rounded-full', soon ? 'bg-amber-500' : 'bg-slate-400 dark:bg-slate-500')} style={{ width: `${Math.max(6, (it.left / days) * 100)}%` }} /></span>{it.left === 1 ? '1 day left' : `${it.left} days left`}</span>
          <span>Deleted {it.d}</span>
        </p>
      </div>
      <div className={cx('flex shrink-0 items-center gap-1', p && 'ml-[3.75rem]')}>
        <Button variant="secondary" size="xs" className={cx('dark:!border-slate-600', p && 'h-9')}><I.RestoreIcon />Restore</Button>
        <span className={cx('inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium', MUTED)}><I.TrashIcon />{p ? <span className="sr-only">Delete Forever</span> : 'Delete Forever'}</span>
      </div>
    </li>
  );
}
export const Board = ({ dark = false, w, h, children }: any) => (
  <div data-explorer-app="" className={cx('font-sans antialiased', dark && 'dark')} style={{ width: w, height: h, overflow: 'hidden', lineHeight: 1.5 }}><div className="size-full bg-slate-50 p-10 dark:bg-slate-950">{children}</div></div>
);
export const Cap = ({ n, children, note }: any) => (
  <div className="flex flex-col gap-0.5 pb-1"><span className="flex items-baseline gap-2 text-[13px] font-semibold text-slate-900 dark:text-slate-100"><span className="rounded bg-slate-900 px-1.5 text-[11px] font-bold leading-[18px] text-white dark:bg-white dark:text-slate-900">{n}</span>{children}</span>{note ? <span className={cx('text-xs', MUTED)}>{note}</span> : null}</div>
);
