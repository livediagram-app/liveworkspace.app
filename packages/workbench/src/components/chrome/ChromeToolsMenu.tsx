'use client';

// The footer's Tools popover (liveworkspace/docs/specs/004-index/footer-tools-menu.md; blueprint FM1 to FM4): one
// button, right of Get Started in every editor's ChromeControls, opening a popover of the tools that work on the whole item
// (Automations, Suggest, Snapshots, History) where each used to be a button of its own. It wears the dialog hero
// header (the tools hung on a pegboard), then a home screen, as a phone's: an icon per tool, four a row, its name
// under it and its count on its corner, with Find's tools (Search, Ask AI) in a dock at the foot. Drawn only while it holds a tool; its rows are worked out from state
// each tool already holds, so opening it fetches nothing. A row opens its tool inside the popover (ToolsView, "Opening a
// tool inside Tools"; blueprint FM6), the band naming it, its back button leading back to the list; Search and Version History close it.

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  DialogCloseButton,
  HoverCard,
  Tooltip,
  lucideGlyph,
  closeDialogSlot,
  openDialogSlot,
  setDialogSlotNode,
  useDialogSlot,
} from '@liveworkspace/ui';
import { lucideCloudUpload, lucideLogIn } from '@liveworkspace/icons/lucide';
import { HERO_TOKEN_STYLE } from '@liveworkspace/ui/dialog-hero';
import { CHROME_BTN, CHROME_BTN_LABELLED, ChromeLabel } from './chrome-button';
import { PopoverOrSheet } from '../primitives/PopoverOrSheet';
import {
  TOOLS_REQUEST_TTL_MS,
  takeToolsView,
  type ToolsViewRequest,
  useToolsDoorItems,
  useToolsViewRequest,
} from './tools-door';
import { TOOLS_HEIGHT_PX, TOOLS_TITLE, ToolsHeader, ToolsView, toolsRoomCap } from './ToolsView';
import { AnimatedHeightBox } from '../primitives/AnimatedHeightBox';

/** The popover's sections, in the order they show; a section with no tool in it is left out. */
export const TOOL_GROUPS = [
  { id: 'find', title: 'Find' },
  { id: 'automate', title: 'Automate' },
  { id: 'collaborate', title: 'Collaborate' },
  { id: 'versions', title: 'Versioning' },
] as const;
export type ChromeToolsGroup = (typeof TOOL_GROUPS)[number]['id'];

/** What a tool's own view is handed: back to the list, Tools closed, and whether it is a phone's drawer. */
export type ToolViewContext = { back: () => void; close: () => void; sheet: boolean };

export type ChromeToolsItem = {
  id: string;
  group: ChromeToolsGroup;
  label: string;
  /** The name under its icon where `label` will not fit there ("Calendar" for Subscribe to Calendar). Without it the
   *  icon shows `label` less a closing ellipsis. */
  shortLabel?: string;
  // The one line under its name: short enough for one line at 480px, truncated past it.
  description: string;
  icon: ReactNode;
  /** Handed the Tools button, for a tool that opens a panel beside it (Suggest). */
  onSelect: (anchor: HTMLElement | null) => void;
  /** `onSelect` opens a dialog, which renders inside Tools in place of a modal (the dialog slot). */
  inPlace?: boolean;
  // A tool used alongside the canvas (livediagram's Slide Deck: picking elements for a slide): a press outside leaves
  // Tools open, and only its close button or Escape shuts it (owner, 2026-11-17).
  keepOpen?: boolean;
  // A tool working on the canvas from a bar of its own (Walkthroughs picking what to hide): Tools stays open, its view
  // kept, but steps out of sight and takes no presses until the mark clears (footer-tools-menu.md "Stepping aside").
  stepAside?: boolean;
  /** The tool's own view, drawn inside Tools (pressing the row calls this, not `onSelect`). */
  view?: (ctx: ToolViewContext) => ReactNode;
  /** What it needs before it works, as badges beside its name in order: "Sign In" for a tool that needs an account,
   *  "Sync Plan" (the app's own noun) for one that needs the item saved to the server. A press opens that tool's gate. */
  badges?: readonly string[];
  /** A mark at the row's end (Automations' on-count, Suggest's waiting count). */
  aside?: ReactNode;
  /** Wants seeing with the popover shut: a dot on the button (amber for a paused rule, the brand's for suggestions
   *  waiting), and `attentionLabel` in its name. */
  attention?: 'amber' | 'brand';
  attentionLabel?: string;
};

// Wide enough for the header's line to sit clear of its art, which stands 108px in from the right edge. The list and
// every tool inside it share it.
export const TOOLS_WIDTH_PX = 480;
// How long a tool's dialog may take to arrive (its code loading) before Tools gives up and goes back to the list.
export const TOOL_ARRIVAL_MS = 10_000;
// A press in these (a dialog or menu a tool opened, drawn outside the popover) is not a press outside it.
const TOOL_SURFACES =
  '[data-dialog-backdrop], [data-anchored-popover], [role="menu"], [role="listbox"]';

// Escape is left alone while a modal dialog is open (one a tool opened over Tools),
// or focus is in a part of a tool that takes Escape itself (a row's in-place confirm, `data-keeps-escape`).
// (A listening microphone keeps its Escape in AnchoredPopover and PhoneDrawer themselves.)
const modalOpen = () =>
  !!document.querySelector('[data-dialog-panel]') ||
  !!document.activeElement?.closest('[data-keeps-escape]');

// An ask to open Tools at a tool that waited too long (its tool never published) is dropped.
const requestStale = (ask: ToolsViewRequest) => Date.now() - ask.at > TOOLS_REQUEST_TTL_MS;

// The tools glyph: a toolbox, its handle and its lid's line.
export function ToolsGlyph({ size = 14 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <rect x="2" y="5" width="12" height="8.5" rx="1.5" />
      <path d="M6 5V3.6c0-.4.3-.6.6-.6h2.8c.3 0 .6.2.6.6V5" />
      <path d="M2 8.5h12M7 8.5v1.2h2V8.5" />
    </svg>
  );
}

// The home screen's icons a row (footer-tools-menu.md "What it holds"): up and down step this far.
export const TOOLS_COLUMNS = 4;

// A tool's icon: its glyph, white, on a rounded square in the brand's 700 (600 in dark), lifting under the pointer, its name under it.
const TILE =
  'group relative flex w-full min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-2xl px-0 pb-1 pt-1.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60';
const ICON =
  'relative flex size-[52px] shrink-0 items-center justify-center rounded-2xl bg-brand-700 text-white dark:bg-brand-600 shadow-[inset_0_-2px_0_rgb(0_0_0/0.14)] transition-transform duration-micro group-hover:-translate-y-0.5 group-focus-visible:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover:translate-y-0 [&_svg]:size-6';
const NAME = 'line-clamp-2 w-full text-xs leading-4 text-slate-700 dark:text-slate-300';

/** The name under a tool's icon: its short name, else its name less the ellipsis that says it opens outside Tools. */
export const toolShortLabel = (item: Pick<ChromeToolsItem, 'label' | 'shortLabel'>) =>
  item.shortLabel ?? item.label.replace(/…$/, '');

// What a tool needs first (Sign In, Sync Plan): a quiet pill beside its name, in the row's own ink.
// A badge is an icon, not its words (owner, 2026-11-23): the words widened every row they sat on. The words stay as
// the badge's name, for a screen reader and the tooltip.
const BADGE =
  'flex size-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-600 ring-1 ring-inset ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700';

const SignInBadgeIcon = lucideGlyph(lucideLogIn, 12);
const SyncBadgeIcon = lucideGlyph(lucideCloudUpload, 12);

// "Sign In" is a door; "Sync <Item>" (the app's own noun) is a cloud to send it to. A badge with other words keeps them.
function ToolBadge({ badge }: { badge: string }) {
  const icon =
    badge === 'Sign In' ? (
      <SignInBadgeIcon />
    ) : badge.startsWith('Sync ') ? (
      <SyncBadgeIcon />
    ) : null;
  if (!icon)
    return (
      <span
        data-tools-badge=""
        className="shrink-0 whitespace-nowrap rounded-full bg-slate-100 px-1.5 py-px text-[10px] font-semibold leading-4 text-slate-600 ring-1 ring-inset ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700"
      >
        <span className="text-optical-line">{badge}</span>
      </span>
    );
  return (
    <Tooltip label={badge}>
      <span data-tools-badge="" role="img" aria-label={badge} className={BADGE}>
        {icon}
      </span>
    </Tooltip>
  );
}

export function ChromeToolsMenu({
  items,
  labelled = false,
}: {
  items: ReadonlyArray<ChromeToolsItem | null>;
  labelled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // The button, held in state (not a ref) so the popover opens from it in render.
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  // The tool open inside the popover, and the dialog slot it waits on (a tool that opens a dialog).
  const [view, setView] = useState<{ id: string; slot: number | null } | null>(null);
  // The row to put focus back on once the list is drawn again.
  const [returnTo, setReturnTo] = useState<string | null>(null);
  // What the live region last said ("Snapshots" on the way in, "Tools" on the way out).
  const [said, setSaid] = useState('');
  // The close was pressed while a tool's dialog was open: once it lets go, Tools closes too.
  const closing = useRef(false);
  const grid = useRef<HTMLDivElement>(null);
  // The list's height as it last showed, so a tool opened from it starts at least that tall: going into a tool only
  // ever grows Tools, never shrinks it (owner, 2026-11-17); the tools' footers keep their buttons at the bottom.
  const [listPx, setListPx] = useState<number | null>(null);
  const titleId = useId();
  const door = useToolsDoorItems();
  const shown = [...items, ...door].filter((i): i is ChromeToolsItem => i !== null);
  const active = view ? (shown.find((i) => i.id === view.id) ?? null) : null;
  const slot = useDialogSlot();
  const ours = view?.slot != null && slot?.seq === view.slot ? slot : null;
  const claimed = ours?.claimed ?? null;

  // How the view on screen arrived: a fade as Tools opens, then forward into a tool and back out to the list.
  const [nav, setNav] = useState<'fade' | 'forward' | 'back'>('fade');
  const toList = useCallback(() => {
    if (view?.slot != null) closeDialogSlot(view.slot);
    setNav('back');
    closing.current = false;
    setView(null);
    setReturnTo(view?.id ?? null);
    setSaid('Tools');
  }, [view]);
  const finish = useCallback(() => {
    if (view?.slot != null) closeDialogSlot(view.slot);
    closing.current = false;
    setView(null);
    setOpen(false);
  }, [view]);
  // Back: through the tool's dialog's own close where it has one (it may ask about unsaved work first).
  const back = () => {
    closing.current = false;
    if (claimed) claimed.close();
    else toList();
  };
  const closeAll = () => {
    if (claimed) {
      closing.current = true;
      claimed.close();
      return;
    }
    finish();
  };
  // Each opening starts on the fade (set as it renders, not in an effect, so the first frame already has it).
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setNav('fade');
  }
  // The room under the band: the popover's own ceiling less the band, past which a view scrolls.
  const [bodyMax, setBodyMax] = useState<number | null>(null);
  // Measured from the list as it shows: the room under the band (bodyMax).
  const measureList = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    const ceiling = parseFloat(getComputedStyle(node).maxHeight);
    const band = node.querySelector<HTMLElement>('[data-dialog-hero]')?.offsetHeight ?? 0;
    setBodyMax(Number.isFinite(ceiling) ? Math.max(0, Math.round(ceiling - band)) : null);
  }, []);
  // The corner close, and a tool closing Tools (a walkthrough starting): focus back on the button.
  const shut = () => {
    closeAll();
    if (!claimed) anchor?.focus({ preventScroll: true });
  };
  const openTool = (item: ChromeToolsItem, at: HTMLElement | null) => {
    setReturnTo(null);
    setNav('forward');
    if (item.view) setView({ id: item.id, slot: null });
    else {
      setView({ id: item.id, slot: openDialogSlot() });
      item.onSelect(at);
    }
    setSaid(item.label);
  };
  // The tool's dialog closed itself (its Cancel, Done or Escape): back to the list, or out, after the close.
  const released = !!ours?.released && !ours.held;
  const leaving = !!ours?.leaving;
  // Measured while the list shows (it changes as rows come and go), kept while a tool is open.
  const listShowing = !view;
  useEffect(() => {
    const node = grid.current;
    if (!listShowing || !node || typeof ResizeObserver === 'undefined') return;
    const measure = () => {
      if (node.offsetHeight > 0) setListPx(node.offsetHeight);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return () => observer.disconnect();
  }, [listShowing, open]);
  useEffect(() => {
    if (!released) return;
    if (closing.current || leaving) {
      finish();
      anchor?.focus({ preventScroll: true });
    } else toList();
  }, [released, leaving, finish, toList, anchor]);
  // A tool's dialog that never arrives (its code failed to load) hands the list back.
  const waiting = view?.slot != null && !claimed;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(toList, TOOL_ARRIVAL_MS);
    return () => clearTimeout(timer);
  }, [waiting, toList]);
  // The row went while its tool was open (Clear Example Content once cleared): back to the list, adjusted as it
  // renders (its slot closes with the slot effect below).
  if (view && !active) {
    setView(null);
    setSaid('Tools');
  }
  // Back on the list: focus on the row that was open.
  useEffect(() => {
    if (view || !returnTo) return;
    grid.current
      ?.querySelector<HTMLElement>(`[data-tools-item="${CSS.escape(returnTo)}"]`)
      ?.focus({ preventScroll: true });
  }, [view, returnTo]);
  // Tools going (the editor leaving) lets go of its slot.
  const slotNow = view?.slot ?? null;
  useEffect(() => {
    if (slotNow === null) return;
    return () => closeDialogSlot(slotNow);
  }, [slotNow]);
  // Asked open at a tool from elsewhere (back from signing in, FM7): opened once Tools lists it.
  const asked = useToolsViewRequest();
  const askedItem = asked ? shown.find((i) => i.id === asked.id && (i.inPlace || i.view)) : null;
  const openAsked = useEffectEvent(
    (ask: ToolsViewRequest, item: ChromeToolsItem, at: HTMLElement) => {
      takeToolsView(ask);
      setOpen(true);
      openTool(item, at);
    },
  );
  useEffect(() => {
    if (!asked) return;
    if (requestStale(asked)) {
      takeToolsView(asked);
      return;
    }
    if (!askedItem || !anchor) return;
    // Opened as the ask's own callback, after this commit, as a press on its row would be.
    let live = true;
    queueMicrotask(() => {
      if (live) openAsked(asked, askedItem, anchor);
    });
    return () => {
      live = false;
    };
  }, [asked, askedItem, anchor]);
  const slotRef = useCallback(
    (node: HTMLDivElement | null) => {
      if (slotNow !== null) setDialogSlotNode(slotNow, node);
    },
    [slotNow],
  );

  if (shown.length === 0) return null;
  const attention = shown.filter((i) => i.attention);
  const name = [
    'Tools',
    ...attention.flatMap((i) => (i.attentionLabel ? [i.attentionLabel] : [])),
  ].join(', ');
  // Amber outranks the brand: a paused rule is a fault, suggestions waiting are only news.
  const dot = attention.some((i) => i.attention === 'amber') ? 'amber' : 'brand';
  // The icons as a grid: left and right one icon, up and down a row (down from the last row into the dock, up from the
  // dock onto the grid's last icon), Home and End to the ends.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const root = grid.current;
    const cards = [...(root?.querySelectorAll<HTMLButtonElement>('[data-tools-item]') ?? [])];
    const at = cards.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const inGrid = root?.querySelectorAll('[data-tools-grid] [data-tools-item]').length ?? 0;
    const lastRow = Math.floor((inGrid - 1) / TOOLS_COLUMNS);
    const down = () => {
      if (at >= inGrid) return -1;
      if (at + TOOLS_COLUMNS < inGrid) return at + TOOLS_COLUMNS;
      return Math.floor(at / TOOLS_COLUMNS) < lastRow ? inGrid - 1 : inGrid;
    };
    const to =
      e.key === 'ArrowLeft'
        ? at - 1
        : e.key === 'ArrowRight'
          ? at + 1
          : e.key === 'ArrowUp'
            ? at < inGrid
              ? at - TOOLS_COLUMNS
              : inGrid - 1
            : e.key === 'ArrowDown'
              ? down()
              : e.key === 'Home'
                ? 0
                : e.key === 'End'
                  ? cards.length - 1
                  : -1;
    if (to < 0 || to >= cards.length) return;
    e.preventDefault();
    cards[to]?.focus();
  };
  const press = (item: ChromeToolsItem) => {
    if (item.inPlace || item.view) {
      openTool(item, anchor);
      return;
    }
    setOpen(false);
    item.onSelect(anchor);
  };
  // One icon, named by the tool's full name (and what it needs first), its hover card adding its line. The dock's
  // icons show no name under them.
  const icon = (item: ChromeToolsItem, named: boolean) => (
    <HoverCard
      key={item.id}
      title={item.label}
      description={item.description}
      block={named}
      pressWithText
    >
      <button
        type="button"
        data-tools-item={item.id}
        data-tools-group={item.group}
        aria-label={[item.label, ...(item.badges ?? [])].join(', ')}
        className={named ? TILE : `${TILE} !w-auto px-1.5`}
        onClick={() => press(item)}
      >
        <span className={ICON}>
          <span aria-hidden className="flex">
            {item.icon}
          </span>
          {item.aside ? (
            <span
              data-tools-aside=""
              className="absolute -right-2 -top-2 flex rounded-full ring-2 ring-white dark:ring-slate-900"
            >
              {item.aside}
            </span>
          ) : null}
          {item.badges?.length ? (
            // What it needs first, overlapping like a phone's stacked badges, each ringed off the icon.
            <span className="absolute -bottom-2 -right-2 flex -space-x-1.5">
              {item.badges.map((badge) => (
                <span
                  key={badge}
                  className="flex rounded-full ring-2 ring-white dark:ring-slate-900"
                >
                  <ToolBadge badge={badge} />
                </span>
              ))}
            </span>
          ) : null}
        </span>
        {named ? <span className={NAME}>{toolShortLabel(item)}</span> : null}
      </button>
    </HoverCard>
  );
  const docked = shown.filter((i) => i.group === 'find');
  // Every other tool, in the groups' order, so each group stays together without a heading.
  const gridded = TOOL_GROUPS.flatMap((g) =>
    g.id === 'find' ? [] : shown.filter((i) => i.group === g.id),
  );
  // One width for the list and every tool inside it, so stepping in and out never moves the popover's sides.
  const width = TOOLS_WIDTH_PX;
  // Escape steps back a level (the tool's dialog asked first), then closes from the list.
  const onEscape = () => {
    if (!view) return false;
    if (claimed) claimed.escape();
    else toList();
    return true;
  };
  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        onClick={() => (open ? closeAll() : setOpen(true))}
        aria-label={name}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-tools-button=""
        className={`${labelled ? `${CHROME_BTN} ${CHROME_BTN_LABELLED}` : CHROME_BTN} ${
          open ? 'bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-white' : ''
        }`}
      >
        <ToolsGlyph />
        <ChromeLabel show={labelled}>Tools</ChromeLabel>
        {attention.length ? (
          <span
            aria-hidden
            data-tools-attention={dot}
            className={`absolute right-1 top-1 size-2 rounded-full ring-2 ring-white dark:ring-slate-900 ${
              dot === 'amber' ? 'bg-amber-500' : 'bg-brand-500'
            }`}
          />
        ) : null}
      </button>
      {open && anchor ? (
        <PopoverOrSheet
          anchor={anchor}
          name={active ? `Tools, ${active.label}` : 'Tools'}
          width={width}
          onClose={closeAll}
          hidden={!!view && !!active?.stepAside}
          levels={
            view
              ? {
                  onEscape,
                  // Stepped aside, Escape is the tool's (Walkthroughs' picking ends on it), never a step back.
                  passEscape: active?.stepAside ? () => true : modalOpen,
                  layer: 'modal',
                  // Every press is "within" for a keep-open tool.
                  keepOpenWithin: active?.keepOpen || active?.stepAside ? '*' : TOOL_SURFACES,
                }
              : undefined
          }
        >
          {(sheet) => (
            <div
              ref={view ? undefined : measureList}
              data-tools-popover=""
              // One height in every app (owner, 2026-11-23): the height liveplanner's list, the longest, stretches to,
              // so Tools is as tall with two tools as with eight, unless the screen is shorter. A phone's drawer keeps
              // its own floor and its 85% cap.
              // The home screen is its icons' height (Thomas, 2026-12-09); a tool takes that one height.
              className={`relative flex max-h-[inherit] flex-1 flex-col [border-radius:inherit] [color-scheme:light] dark:[color-scheme:dark] ${
                view ? 'min-h-[min(500px,calc(100dvh-2rem))]' : ''
              }`}
              style={
                sheet || !view
                  ? HERO_TOKEN_STYLE
                  : {
                      ...HERO_TOKEN_STYLE,
                      // Never past the room above the button (footer-tools-menu.md "Tools fits the window").
                      minHeight: toolsRoomCap(TOOLS_HEIGHT_PX),
                    }
              }
            >
              <p aria-live="polite" data-tools-live="" className="sr-only">
                {said}
              </p>
              {/* The band heads every view of Tools, the list and each tool, so moving between them never changes the
              popover's top: on a tool it names it, its title mark the way back (FM6). */}
              <ToolsHeader
                titleId={titleId}
                tool={view && active ? active : null}
                onBack={back}
                sheet={sheet}
              />
              {/* Going into a tool slides it in from the right, as a phone opens a menu; back slides the list in from the
              left. The height eases between them (never under the list's floor), and scrolls past the room there is. */}
              <AnimatedHeightBox
                viewKey={view && active ? `${view.id}:${view.slot ?? 'view'}` : 'list'}
                enter={nav}
                maxPx={bodyMax ?? undefined}
                // A tool loading in steps never shrinks and grows back (owner, 2026-11-17, asked three times).
                settle
                // A phone's drawer fills what it is dragged to (owner, 2026-11-17), the tool growing with it.
                fill={sheet}
                className={`flex min-h-0 flex-col ${sheet ? 'flex-1' : ''}`}
              >
                {view && active ? (
                  <ToolsView
                    key={`${view.id}:${view.slot ?? 'view'}`}
                    id={view.id}
                    label={active.label}
                    sheet={sheet}
                    tall={claimed?.size === '3xl'}
                    floorPx={listPx}
                    waiting={waiting}
                    slotRef={view.slot != null ? slotRef : undefined}
                  >
                    {active.view?.({ back: toList, close: shut, sheet })}
                  </ToolsView>
                ) : (
                  <div
                    ref={grid}
                    onKeyDown={onKeyDown}
                    data-tools-home=""
                    // A drawer scrolls the home screen past its room.
                    className={`flex flex-col ${sheet ? 'min-h-0 overflow-y-auto overscroll-contain' : ''}`}
                  >
                    {gridded.length ? (
                      <div
                        role="group"
                        aria-label={TOOLS_TITLE}
                        data-tools-grid=""
                        className="grid grid-cols-4 gap-x-1 gap-y-4 px-3 pb-4 pt-5"
                      >
                        {gridded.map((item) => icon(item, true))}
                      </div>
                    ) : null}
                    {docked.length ? (
                      <div
                        role="group"
                        aria-label="Find"
                        data-tools-dock=""
                        className={`mx-3 mb-3 flex justify-center gap-6 rounded-[22px] bg-[var(--hero-soft)] p-2.5 shadow-[inset_0_0_0_1px_var(--hero-line)] ${
                          gridded.length ? '' : 'mt-4'
                        }`}
                      >
                        {docked.map((item) => icon(item, false))}
                      </div>
                    ) : null}
                  </div>
                )}
              </AnimatedHeightBox>
              {/* The close in the band's top right, on the list and on a tool alike: the 44px circle centres on the
              100px band's row (top-7) and keeps its inset (right-4, sm:right-6), as a hero header's own close does.
              Last in the DOM, so opening focuses the first tool (or the band's back button), not the close. */}
              <div className="absolute right-4 top-7 sm:right-6">
                <DialogCloseButton onClick={shut} />
              </div>
            </div>
          )}
        </PopoverOrSheet>
      ) : null}
    </>
  );
}
