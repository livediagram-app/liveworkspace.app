'use client';

// The site switcher (liveworkspace/docs/specs/010-site/site-switcher.md): hover the logo and a card shows the apps by
// category, a rail of Work, Knowledge and People with the chosen one's apps beside it, and liveworkspace across the foot,
// one click to any of them. It wraps whatever logo the header
// draws (the Brand, tinted or not), so the logo itself still links home.
//
// Opens three ways: hover on a pointer (CSS group-hover, the chevron fading in to say so), a tap on
// the logo or the chevron on touch (the chevron always shown there, since nothing hovers), and the
// chevron as a menu button from the keyboard (docs/specs/004-interface-design/menus.md). A tap on the
// logo (a touch press, told by its pointerdown, so an iPad's trackpad still clicks) opens the card instead
// of following it, and the current site's row then leads where the logo did, so home is two taps; a mouse click or Enter on the logo still follows it. Links are plain <a> to each site's
// own origin: every site is a different one, at its home (its landing page, the Explorer's header too: Work Tracker
// 1866) unless the header says where (`hrefFor`: the Community's header leads to each site's Community). A row that
// leads to the page already open only closes the card, never reloads it. Each product binds it to its app (its
// SiteSwitcher), whose prism every row's mark is drawn in, tinted with that row's accent.

import { BrandMark, type BrandApp } from '@liveworkspace/brand';
import {
  appsByCategory,
  listedAppSites,
  PLATFORM_SITE,
  siteHrefFrom,
  type AppCategory,
  type AppSite,
  type Site,
  type SiteId,
} from '@liveworkspace/sites';
import {
  memo,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { ChevronDownIcon, ChevronRightIcon } from './icons/navigation';
import { useMenu, useMenuButton } from './menu';
import { RailList } from './rail-list/RailList';
import type { TabbedLists } from './rail-list/TabbedLists';
import { isTouchTap } from './touch-tap';
import { useClickOutside } from './useClickOutside';
import { useMediaQuery } from './useMediaQuery';

const LISTED = listedAppSites('switcher');
// Below `sm`: the card is as wide as the page, and its categories are tabs.
const PHONE = '(max-width: 639.98px)';

const subscribeNever = () => () => {};
const pageHost = () => window.location.host;
const noHost = () => '';

// The open menu's name. Given to useMenu: an aria-label on the surface itself is overwritten by its trigger's name.
const MENU_LABEL = 'liveworkspace sites';
const LOGO_SLOT: CSSProperties = { display: 'contents' };

/** Whether `href`, read against the page's address, is the page already open: the same origin, path and query (the
 *  hash aside, which moves within the page rather than loading it). */
export function isThisPage(href: string): boolean {
  const here = new URL(window.location.href);
  const there = new URL(href, here);
  return (
    there.origin === here.origin && there.pathname === here.pathname && there.search === here.search
  );
}

// A click that opens the link elsewhere (a new tab or window), which a row never cancels.
const opensElsewhere = (e: MouseEvent) =>
  e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

export function SiteSwitcher({
  app,
  current,
  hrefFor,
  sites = LISTED,
  children,
  className = '',
}: {
  // The app whose header this is.
  app: BrandApp;
  // The site this header belongs to, marked in the list.
  current: SiteId;
  // Where each site's row leads (its home when absent).
  hrefFor?: ((site: Site) => string) | null;
  // The apps it lists; only a test hands in others.
  sites?: readonly AppSite[];
  // The logo.
  children: ReactNode;
  className?: string;
}) {
  const { open, openMenu, close, toggle, trigger, setTrigger, initialFocus, onTriggerKeyDown } =
    useMenuButton();
  // Where the logo leads, kept once a tap on it opened the card: the current site's row goes there instead.
  const [logoHref, setLogoHref] = useState<string | null>(null);
  const groups = useMemo(() => appsByCategory(sites), [sites]);
  // The category looked at; until one is, the one the current site is in (Work from liveworkspace).
  const [chosen, setChosen] = useState<string | null>(null);
  const home = groups.find(({ apps }) => apps.some(({ id }) => id === current)) ?? groups[0];
  const shown = chosen ?? home?.id ?? '';
  // Whether the card has been wanted yet: what only an open card needs (the rail's logos, the phone's form) waits for it.
  const [wanted, setWanted] = useState(false);
  const [wasOpen, setWasOpen] = useState(false);
  // The phone's form is its own chunk, fetched once the page is up on a phone, so no page's first load carries it
  // (blueprints/site.md "Performance and limits"). Should a tap beat it, the card opens in its wide form meanwhile.
  const narrow = useMediaQuery(PHONE);
  const [Tabbed, setTabbed] = useState<typeof TabbedLists | null>(null);
  useEffect(() => {
    if (!narrow) return;
    import('./rail-list/TabbedLists').then(
      (m) => setTabbed(() => m.TabbedLists),
      () => {},
    );
  }, [narrow]);
  const Phone = narrow && wanted ? Tabbed : null;
  const idBase = useId();
  const ref = useRef<HTMLDivElement>(null);
  // The pointer that pressed the logo last, read at its click: iOS Safari's click from a tap can name a mouse.
  const pressedWith = useRef<string | null>(null);
  const { attach, surfaceProps } = useMenu({
    open,
    onClose: close,
    trigger,
    initialFocus,
    label: MENU_LABEL,
  });
  useClickOutside(ref, close, open);
  // Each opening starts on the current site's category.
  if (open && !wasOpen) {
    setWasOpen(true);
    setWanted(true);
    setChosen(null);
  } else if (!open && wasOpen) setWasOpen(false);
  // A row picked: the card closes, and a row that leads to this very page (the current site's, on its home) goes
  // nowhere rather than reloading it (Work Tracker 1866).
  const onPick = useCallback(
    (e: MouseEvent<HTMLAnchorElement>) => {
      if (!opensElsewhere(e) && isThisPage(e.currentTarget.href)) e.preventDefault();
      close();
    },
    [close],
  );
  // The page's host, in the browser only: a staging page links each site's staging origin (siteHrefFrom). The server's
  // markup has none, since the static pages are built once for production and staging.
  const host = useSyncExternalStore(subscribeNever, pageHost, noHost);
  const hrefOf = (site: Site) =>
    site.id === current && logoHref !== null
      ? logoHref
      : siteHrefFrom(site, hrefFor ? hrefFor(site) : site.url, host);
  // Captured before the logo's own handlers, so a framework link never starts its navigation. With the card open
  // the tap is left alone and follows the logo.
  const onLogoPointerDown = (e: PointerEvent<HTMLElement>) => {
    pressedWith.current = e.pointerType;
  };
  const onLogoClick = (e: MouseEvent<HTMLElement>) => {
    const pointer = pressedWith.current;
    pressedWith.current = null;
    if (open || !isTouchTap(e.nativeEvent, pointer)) return;
    const link = e.target instanceof Element ? e.target.closest('a[href]') : null;
    if (!link || !e.currentTarget.contains(link)) return;
    e.preventDefault();
    e.stopPropagation();
    setLogoHref(link.getAttribute('href'));
    openMenu('checked');
  };

  const list = (group: AppCategory<AppSite>) => (
    <div className="flex flex-col p-1.5">
      {group.apps.map((site) => (
        <SiteRow
          key={site.id}
          app={app}
          site={site}
          line={site.makes}
          href={hrefOf(site)}
          isCurrent={site.id === current}
          onPick={onPick}
        />
      ))}
    </div>
  );
  const platform = (
    <SiteRow
      app={app}
      site={PLATFORM_SITE}
      line={PLATFORM_SITE.pitch}
      href={hrefOf(PLATFORM_SITE)}
      isCurrent={current === PLATFORM_SITE.id}
      onPick={onPick}
      platform
    />
  );

  return (
    <div
      ref={ref}
      onPointerEnter={() => {
        setWanted(true);
        if (!open) setChosen(null);
      }}
      className={`group/sites relative flex items-center ${className}`}
    >
      {/* No box of its own (an inline style, so no app's stylesheet has to generate it): the logo stays the flex item. */}
      <span style={LOGO_SLOT} onPointerDownCapture={onLogoPointerDown} onClickCapture={onLogoClick}>
        {children}
      </span>
      <button
        ref={setTrigger}
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Switch site"
        onClick={toggle}
        onKeyDown={onTriggerKeyDown}
        className={`relative ml-0.5 flex h-7 w-5 items-center justify-center touch-target-y rounded-md text-slate-400 outline-none transition-opacity duration-micro hover:text-slate-600 focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-brand-500 group-hover/sites:opacity-100 pointer-coarse:opacity-100 dark:text-slate-400 dark:hover:text-slate-200 ${
          open ? 'opacity-100' : 'opacity-0'
        }`}
      >
        <ChevronDownIcon
          size={12}
          className={`h-3 w-3 transition-transform duration-micro group-hover/sites:[transform:rotate(180deg)] ${
            open ? '[transform:rotate(180deg)]' : ''
          }`}
        />
      </button>

      {/* pt-2 is a transparent bridge, so the pointer can travel from the logo to the card without
          crossing a gap that would close it. Below `sm` the card spans the screen between the 16px page gutters:
          it hangs from the logo, which sits on the left gutter, and is the screen less both gutters wide. Never
          `fixed`: a header with a backdrop blur is the box a fixed child is placed in, which put the card above
          the screen. */}
      <div
        className={`absolute left-0 top-full z-50 pt-2 transition-all duration-micro group-hover/sites:visible group-hover/sites:opacity-100 ${
          open ? 'visible opacity-100' : 'invisible opacity-0'
        }`}
      >
        <div
          ref={attach}
          {...surfaceProps}
          className="w-[33.5rem] max-w-[calc(100vw-2rem)] overflow-hidden outline-none rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/10 max-sm:w-[calc(100vw-2rem)] dark:border-slate-700 dark:bg-slate-800 dark:shadow-black/30"
        >
          {Phone ? (
            <Phone
              groups={groups}
              shown={shown}
              onShow={setChosen}
              label="Categories"
              idBase={idBase}
              inMenu
              head={
                <div className="border-b border-slate-200 dark:border-slate-700">{platform}</div>
              }
              list={list}
              barClassName="m-2 mb-0.5"
            />
          ) : (
            <RailList
              groups={groups}
              shown={shown}
              onShow={setChosen}
              railLabel="Categories"
              className="grid-cols-[13rem_minmax(0,1fr)]"
              railClassName="flex flex-col gap-px border-r border-slate-200 bg-slate-50 p-1.5 dark:border-slate-700 dark:bg-slate-900/40"
              row={(group, on) => <CategoryRow app={app} group={group} on={on} logos={wanted} />}
              list={list}
              foot={
                <div className="border-t border-slate-200 dark:border-slate-700">{platform}</div>
              }
            />
          )}
        </div>
      </div>
    </div>
  );
}

const ROW_RING =
  'outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 dark:focus-visible:ring-brand-400';

// A category in the rail: its name over its apps' logos. One of a set in the menu, so opening the card from the keyboard
// starts on the chosen one.
function CategoryRow({
  app,
  group,
  on,
  logos,
}: {
  app: BrandApp;
  group: AppCategory<AppSite>;
  on: boolean;
  // Drawn once the card is first wanted: every page carries this card, and few open it.
  logos: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={on}
      tabIndex={-1}
      data-arrow="name"
      className={`flex h-16 w-full cursor-pointer items-center gap-2 rounded-lg border px-3 text-left transition-colors duration-micro ${ROW_RING} ${
        on
          ? 'border-slate-200 bg-white shadow-sm dark:border-slate-600 dark:bg-slate-700'
          : 'border-transparent hover:bg-slate-100 active:bg-slate-200/70 dark:hover:bg-slate-700/50 dark:active:bg-slate-700'
      }`}
    >
      <span className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="text-[15px] leading-none font-semibold text-slate-800 dark:text-slate-100">
          {group.name}
        </span>
        <span aria-hidden="true" className="flex h-4 items-center [&>*+*]:-ml-1">
          {logos
            ? group.apps.map((site) => (
                <BrandMark
                  key={site.id}
                  app={app}
                  accentColor={site.accent}
                  className="size-4 shrink-0"
                />
              ))
            : null}
        </span>
      </span>
      {on ? (
        <ChevronRightIcon size={14} className="shrink-0 text-slate-400 dark:text-slate-300" />
      ) : null}
    </button>
  );
}

// "live" in the site's colour, deep on light and its light shade on dark, as each site's own header draws it; the name
// without ".app" (the row already links to the site).
function Wordmark({ site }: { site: Site }) {
  return (
    <span
      className="truncate text-sm leading-tight font-semibold text-slate-800 dark:text-slate-100"
      style={{ '--site-ink': site.deep, '--site-ink-dark': site.light } as CSSProperties}
    >
      <span className="text-[var(--site-ink)] dark:text-[var(--site-ink-dark)]">live</span>
      {site.name.replace(/^live/, '')}
    </span>
  );
}

const SiteRow = memo(function SiteRow({
  app,
  site,
  line,
  href,
  isCurrent,
  onPick,
  platform = false,
}: {
  app: BrandApp;
  site: Site;
  // What an app makes, or what liveworkspace is.
  line: string;
  href: string;
  isCurrent: boolean;
  onPick: (e: MouseEvent<HTMLAnchorElement>) => void;
  // liveworkspace's own, edge to edge on a grey wash.
  platform?: boolean;
}) {
  const here = isCurrent ? (
    <span
      aria-hidden="true"
      className="shrink-0 text-[11px] font-medium text-slate-500 dark:text-slate-400"
    >
      You’re here
    </span>
  ) : null;
  return (
    <a
      href={href}
      role="menuitem"
      tabIndex={-1}
      data-arrow="name"
      data-arrow-row=""
      aria-current={isCurrent ? 'page' : undefined}
      onClick={onPick}
      className={`flex min-w-0 items-center gap-3 transition-colors duration-micro ${ROW_RING} ${
        platform
          ? 'h-15 bg-linear-to-r from-slate-200/70 to-transparent px-4 hover:bg-slate-100 active:bg-slate-200/70 dark:from-slate-700/80 dark:hover:bg-slate-700/60 dark:active:bg-slate-700'
          : 'h-[57px] rounded-lg px-2.5 max-sm:h-[59px] hover:bg-slate-100 active:bg-slate-200/70 dark:hover:bg-slate-700/60 dark:active:bg-slate-700'
      }`}
    >
      <BrandMark app={app} accentColor={site.accent} className="size-[34px] shrink-0" />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {/* An app's mark is on its name's line, so the line under it has the row's whole width. */}
        <span className="flex min-w-0 items-baseline justify-between gap-2">
          <Wordmark site={site} />
          {platform ? null : here}
        </span>{' '}
        {/* Cut nowhere: beside "You're here" on a 320px phone it takes two lines. */}
        <span className="truncate text-xs text-slate-500 max-[359px]:leading-tight max-[359px]:whitespace-normal dark:text-slate-400">
          {line}
        </span>
      </span>
      {platform ? here : null}
    </a>
  );
});
