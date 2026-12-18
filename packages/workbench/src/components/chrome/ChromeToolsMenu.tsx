'use client';

// The footer's Tools popover (liveworkspace/docs/specs/004-index/footer-tools-menu.md; blueprint FM1 to FM4): one
// button, right of Learn in every editor's ChromeControls, opening a popover of the tools that work on the whole item
// (Automations, Suggest, Snapshots, History) where each used to be a button of its own. It wears the dialog hero
// header (the tools hung on a pegboard), then a home screen, as a phone's: an icon per tool, three a row, its name
// under it and its count on its corner, Find's tools (Search, Ask AI) first. Drawn only while it holds a tool; its rows are worked out from state
// each tool already holds, so opening it fetches nothing. A row opens its tool inside the popover (ToolsView, "Opening a
// tool inside Tools"; blueprint FM6), the band naming it, its back button leading back to the list; Search and Version History close it.

import {
  useCallback,
  useEffect,
  useEffectEvent,
  useId,
  useRef,
  useState,
  ViewTransition,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  CountBadge,
  HeaderCloseWell,
  closeDialogSlot,
  openDialogSlot,
  setDialogSlotNode,
  useDialogSlot,
} from '@liveworkspace/ui';
import { HERO_TOKEN_STYLE } from '@liveworkspace/ui/dialog-hero';
import { workbenchHelp } from '../primitives/WorkbenchHelp';
import { CHROME_BTN, CHROME_BTN_LABELLED, ChromeLabel } from './chrome-button';
import { PopoverOrSheet } from '../primitives/PopoverOrSheet';
import {
  TOOLS_REQUEST_TTL_MS,
  takeToolsView,
  TOOLS_HOME,
  type ToolsViewRequest,
  useToolsDoorItems,
  useToolsViewRequest,
} from './tools-door';
import { TOOLS_TITLE, ToolsHeader, ToolsView } from './ToolsView';
import { AnimatedHeightBox } from '../primitives/AnimatedHeightBox';
import { useLatest } from '../../hooks/ui/useLatest';
import { useIsMobileViewport } from '../../hooks/ui/useIsMobileViewport';
import { TOOLS_SWAP_UPDATE, useToolsCrossFade } from './useToolsCrossFade';
import { useToolReveal } from './useToolReveal';
import { setToolsOpenState, usePublishOfferedTools } from './tools-bar-store';
import { useToolPins } from './pinned-tools-host';
import { ToolPinButton, ToolPinLine } from './ToolPin';
import { toolName } from './tool-pins';
import { APP_ITEMS, type AppName } from '@liveworkspace/sites';
import { GateDoor, openSignInGate } from '../gate/gate-door';

/** The groups a tool names (its `group`), in the order they show. Tools differ by app and mode, so each tool says
 *  where it belongs; the popover sorts them into TOOL_CATEGORIES. */
export const TOOL_GROUPS = [
  { id: 'find', title: 'Find' },
  { id: 'automate', title: 'Automate' },
  { id: 'collaborate', title: 'Collaborate' },
  // The corner's tools that work on what is on screen (Layers, Tidy Up, Contents, Card Types; footer-tools-menu.md
  // "The corner's buttons are tools").
  { id: 'canvas', title: 'Canvas' },
  { id: 'versions', title: 'Versioning' },
] as const;
export type ChromeToolsGroup = (typeof TOOL_GROUPS)[number]['id'];

/** The popover's categories, at most four, each under its heading (footer-tools-menu.md "The grid, in four
 *  categories"): a category with no tool in the app or mode on show is left out, and a lone one shows no heading. */
export const TOOL_CATEGORIES: readonly {
  id: string;
  title: string;
  groups: readonly ChromeToolsGroup[];
}[] = [
  { id: 'find', title: 'Find', groups: ['find'] },
  { id: 'automate', title: 'Automate', groups: ['automate'] },
  { id: 'collaborate', title: 'Collaborate', groups: ['collaborate'] },
  { id: 'organise', title: 'Organise', groups: ['canvas', 'versions'] },
];

// Each category in its own soft panel, titled in sentence case (footer-tools-menu.md "The grid, in four categories").
const CATEGORY_PANEL = 'rounded-[18px] px-2 pb-3.5 pt-3';
// One step darker for each category down the list, so neighbours read apart.
const CATEGORY_TINTS = [
  'bg-slate-50 dark:bg-white/[0.03]',
  'bg-slate-100/60 dark:bg-white/[0.05]',
  'bg-slate-100 dark:bg-white/[0.07]',
  'bg-slate-200/55 dark:bg-white/[0.09]',
];
const CATEGORY_HEADING =
  'col-span-full -mb-1 px-1.5 text-[12.5px] font-semibold text-slate-700 dark:text-slate-300';

/** A level a tool opens inside its own view (a meeting in Meetings): the band's back button and Escape call `back`. */
export type ToolViewStep = { back: () => void };

/** What a tool's own view is handed: back to the list, Tools closed, whether it is a phone's drawer, and `nest`, to
 *  hand Tools a level of its own while it shows (null as it leaves; footer-tools-menu.md "A level inside a tool"). */
export type ToolViewContext = {
  back: () => void;
  close: () => void;
  sheet: boolean;
  nest: (step: ToolViewStep | null) => void;
};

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
  /** What it needs before it works, in order: "Sign In" for a tool that needs an account, "Sync Plan" (the app's own
   *  noun) for one that needs the item saved to the server. Not drawn on its icon (Thomas, 2026-12-09): a press opens
   *  the tool, whose gate or view says what is missing. */
  badges?: readonly string[];
  /** How many the tool holds (Automations' rules, an item's walkthroughs, meetings or slides), drawn on its icon's
   *  corner by `ToolCountBadge` (none at 0). */
  count?: ToolCount;
  /** Any other mark on its icon's corner (Subscribe to Calendar's Pro mark), drawn only while no count shows. */
  aside?: ReactNode;
  /** Wants seeing with the popover shut: a dot on the button (amber for a paused rule, the brand's for suggestions
   *  waiting), and `attentionLabel` in its name. */
  attention?: 'amber' | 'brand';
  attentionLabel?: string;
  /** Its place in its group, lower first (Edit with AI, 1, after Ask AI); 0 when absent, ties in the order given. */
  rank?: number;
  /** Starts pinned to the bottom-right bar where it is offered (footer-tools-menu.md "Defaults and what stays fixed"):
   *  a tool that was a cluster button of its own (Timer, Vote, Poll, Layers, Collaborate), so nothing disappears. */
  pinnedByDefault?: boolean;
  /** Its place among the default pins in the bar, lower first (the corner's old order, `CORNER_ORDER`); 0 when absent. */
  cornerOrder?: number;
  /** In the pinned bar, no hairline between it and the tool before it when both share this seam (a corner strip that
   *  had no dividers: livedesign's Contents, Photo, Inspect and Flow). */
  seam?: string;
  /** Its own button in the pinned bar (the Timer's running clock, the Vote's dots left), in place of the plain one. */
  pinnedButton?: (props: PinnedButtonProps) => ReactNode;
  /** Its own panel is open (a session tool's popover): its pinned button shows pressed. */
  active?: boolean;
  /** Stays in the pinned bar in Zen (the session tools, as the Session strip did). */
  keepInZen?: boolean;
  /** Its Help, the app's help link in its `header` look, in Tools' Help and close pill while the tool is open; the
   *  article on Tools otherwise. */
  help?: ReactNode;
};

/** What a tool's own pinned button is handed: a hairline before it after the first, and the press, with the button. */
export type PinnedButtonProps = { divided: boolean; onPress: (button: HTMLElement) => void };

/** A tool's count (footer-tools-menu.md "Marks on an icon"; Work Tracker 1675): the figure, what one and many of
 *  them are called for its spoken label ("1 rule", "12 rules"), the most its read returns (Meetings' 20, shown "20+"),
 *  and amber for one with a fault in it (a paused rule). */
export type ToolCount = {
  value: number;
  one: string;
  many: string;
  cap?: number;
  tone?: 'brand' | 'amber';
};

/** Past this a count reads "99+", as a phone's badge does. */
export const TOOL_COUNT_MAX = 99;

/** What the badge shows: null at 0 (no badge), "<cap>+" at its read's cap, "99+" past 99, else the figure. */
export function toolCountText({ value, cap }: Pick<ToolCount, 'value' | 'cap'>): string | null {
  if (!(value > 0)) return null;
  if (cap !== undefined && value >= cap && cap <= TOOL_COUNT_MAX) return `${cap}+`;
  if (value > TOOL_COUNT_MAX) return `${TOOL_COUNT_MAX}+`;
  return String(value);
}

/** What the badge says: "12 rules", "1 meeting", "20+ meetings"; empty at 0. */
export function toolCountLabel(count: ToolCount): string {
  const text = toolCountText(count);
  if (text === null) return '';
  return `${text} ${text === '1' ? count.one : count.many}`;
}

/** The one count badge every tool's icon wears (footer-tools-menu.md "Marks on an icon"): a brand pill (amber for a
 *  fault), its figure capped, its label spoken. Nothing at 0. */
export function ToolCountBadge({ count, id }: { count: ToolCount; id?: string }) {
  const text = toolCountText(count);
  if (text === null) return null;
  return (
    <span
      id={id}
      role="img"
      aria-label={toolCountLabel(count)}
      data-tools-count=""
      className="flex"
    >
      <CountBadge size="md" tone={count.tone ?? 'brand'}>
        {text}
      </CountBadge>
    </span>
  );
}

// Wide enough for the header's line to sit clear of its art, which stands 108px in from the right edge. The list and
// every tool inside it share it.
export const TOOLS_WIDTH_PX = 440;
// How long a tool's dialog may take to arrive (its code loading) before Tools gives up and goes back to the list.
export const TOOL_ARRIVAL_MS = 10_000;
// A press in these (a dialog or menu a tool opened, drawn outside the popover) is not a press outside it.
const TOOL_SURFACES =
  '[data-dialog-backdrop], [data-anchored-popover], [role="menu"], [role="listbox"]';

// Escape is left alone while a modal dialog is open (one a tool opened over Tools),
// or focus is in a part of a tool that takes Escape itself (a row's in-place confirm or rename, `data-keeps-escape`,
// or a row's menu, which closes on it alone).
// (A listening microphone keeps its Escape in AnchoredPopover and PhoneDrawer themselves.)
const modalOpen = () =>
  !!document.querySelector('[data-dialog-panel]') ||
  !!document.activeElement?.closest('[data-keeps-escape], [role="menu"]');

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
/** Icons a row: four in the popover (Thomas, 2026-12-18: "you can fit 4 items per row ... on desktop"), three in a
 *  phone's drawer. */
export const TOOLS_COLUMNS = 4;
export const TOOLS_SHEET_COLUMNS = 3;

// A tool's icon: its glyph, white, on a rounded square in the brand's 700 (600 in dark), lifting under the pointer, its name under it.
const TILE =
  'group relative flex w-full min-w-0 cursor-pointer flex-col items-center gap-1.5 rounded-2xl px-0 pb-1 pt-1.5 text-center outline-none focus-visible:ring-2 focus-visible:ring-brand-400/60';
const ICON =
  'relative flex size-[44px] shrink-0 items-center justify-center rounded-[13px] bg-brand-700 text-white dark:bg-brand-600 shadow-[inset_0_-2px_0_rgb(0_0_0/0.14)] transition-transform duration-micro group-hover/tile:-translate-y-0.5 group-focus-visible:-translate-y-0.5 motion-reduce:transition-none motion-reduce:group-hover/tile:translate-y-0 [&_svg]:size-5';
const NAME = 'line-clamp-2 w-full text-xs leading-4 text-slate-700 dark:text-slate-300';

/** The name under a tool's icon: its short name, else its name less the ellipsis that says it opens outside Tools. */
// A tool that opens a dialog keeps its closing ellipsis under its icon (Thomas, 2026-12-18: "Automations should have a
// ... because it opens a modal, same with search"), a short name too ("Roadmap…").
export const toolShortLabel = (item: Pick<ChromeToolsItem, 'label' | 'shortLabel'>) =>
  item.shortLabel
    ? `${item.shortLabel.replace(/…$/, '')}${item.label.endsWith('…') ? '…' : ''}`
    : item.label;

export function ChromeToolsMenu({
  items,
  app,
  labelled = false,
  headless = false,
}: {
  items: ReadonlyArray<ChromeToolsItem | null>;
  /** The app: its word for what it shows (canvas, plan, document, design, space, knowledgebase) for the pin hint, and the
   *  Sign In screen a gated tool opens. Absent in Zen's headless Tools, which shows neither. */
  app?: AppName;
  labelled?: boolean;
  /** No button of its own: Zen's Tools, opened only from a pinned button (footer-tools-menu.md "Zen"). */
  headless?: boolean;
}) {
  const [open, setOpen] = useState(false);
  // The button, held in state (not a ref) so the popover opens from it in render.
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);
  // A pinned button Tools was opened from (footer-tools-menu.md "The pinned bar"): it hangs from that, not its own button.
  const [hungFrom, setHungFrom] = useState<HTMLElement | null>(null);
  // The tool open inside the popover, and the dialog slot it waits on (a tool that opens a dialog).
  const [view, setView] = useState<{ id: string; slot: number | null } | null>(null);
  // The row to put focus back on once the list is drawn again.
  const [returnTo, setReturnTo] = useState<string | null>(null);
  // What the live region last said ("Snapshots" on the way in, "Tools" on the way out).
  const [said, setSaid] = useState('');
  // A level the open tool opened inside its view (a meeting in Meetings): back and Escape step out of it first.
  const [step, setStep] = useState<ToolViewStep | null>(null);
  // The close was pressed while a tool's dialog was open: once it lets go, Tools closes too.
  const closing = useRef(false);
  const grid = useRef<HTMLDivElement>(null);
  // The list's height as it last showed, so a tool opened from it starts at least that tall: going into a tool only
  // ever grows Tools, never shrinks it (owner, 2026-11-17); the tools' footers keep their buttons at the bottom.
  const [listPx, setListPx] = useState<number | null>(null);
  const titleId = useId();
  const door = useToolsDoorItems();
  const shown = [...items, ...door].filter((i): i is ChromeToolsItem => i !== null);
  // Offered to the pinned bar, and pinned in the mode showing (FM13).
  usePublishOfferedTools(shown);
  const pins = useToolPins(shown);
  const active = view ? (shown.find((i) => i.id === view.id) ?? null) : null;
  const slot = useDialogSlot();
  const ours = view?.slot != null && slot?.seq === view.slot ? slot : null;
  const claimed = ours?.claimed ?? null;

  // Off a phone, the list and a tool cross-fade as two panels (useToolsCrossFade).
  const phone = useIsMobileViewport();
  const crossFade = useToolsCrossFade(open, phone);
  // How the view on screen arrived: a fade as Tools opens, then forward into a tool and back out to the list.
  const [nav, setNav] = useState<'fade' | 'forward' | 'back'>('fade');
  const toList = useCallback(() => {
    crossFade(() => {
      if (view?.slot != null) closeDialogSlot(view.slot);
      setNav(phone ? 'back' : 'fade');
      closing.current = false;
      setStep(null);
      setView(null);
      setReturnTo(view?.id ?? null);
      setSaid('Tools');
    });
  }, [view, crossFade, phone]);
  const finish = useCallback(() => {
    if (view?.slot != null) closeDialogSlot(view.slot);
    closing.current = false;
    setStep(null);
    setView(null);
    setOpen(false);
    setHungFrom(null);
  }, [view]);
  // Back: through the tool's dialog's own close where it has one (it may ask about unsaved work first).
  const back = () => {
    closing.current = false;
    if (step) step.back();
    else if (claimed) claimed.close();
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
  // The popover's body, which a tool opened straight from its pinned button is held out of sight in until it has
  // drawn (useToolReveal, Work Tracker 1959), and the list is measured from.
  const [popoverNode, setPopoverNode] = useState<HTMLDivElement | null>(null);
  const popoverRef = useCallback(
    (node: HTMLDivElement | null) => {
      setPopoverNode(node);
      if (!view) measureList(node);
    },
    [view, measureList],
  );
  const viewKey = view ? `${view.id}:${view.slot ?? 'view'}` : null;
  const held = useToolReveal(open, viewKey, popoverNode);
  // The corner close, and a tool closing Tools (a walkthrough starting): focus back on the button.
  // Where focus goes back to as Tools closes: the pinned button it hung from, else its own.
  const home = hungFrom?.isConnected ? hungFrom : anchor;
  const shut = () => {
    closeAll();
    if (!claimed) home?.focus({ preventScroll: true });
  };
  const openTool = (item: ChromeToolsItem, at: HTMLElement | null) => {
    // A tool that draws its own view but needs an account: the Sign In screen, as the full modal, Tools closing behind
    // it (sync-and-sign-in-screens.md "From Tools").
    if (app && item.view && item.badges?.includes('Sign In')) {
      finish();
      openSignInGate({ app, tool: toolName(item.label) });
      return;
    }
    crossFade(() => {
      setReturnTo(null);
      setStep(null);
      setNav(phone ? 'forward' : 'fade');
      if (item.view) setView({ id: item.id, slot: null });
      else {
        setView({ id: item.id, slot: openDialogSlot() });
        item.onSelect(at);
      }
      setSaid(item.label);
    });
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
      home?.focus({ preventScroll: true });
    } else toList();
  }, [released, leaving, finish, toList, home]);
  // A tool's dialog that never arrives (its code failed to load) hands the list back.
  const waiting = view?.slot != null && !claimed;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(toList, TOOL_ARRIVAL_MS);
    return () => clearTimeout(timer);
  }, [waiting, toList]);
  // The row went while its tool was open (Clear Example Content once cleared), or it no longer has a view to draw
  // (Walkthroughs turning into its sign-in gate as its list answers): back to the list, adjusted as it renders (its
  // slot closes with the slot effect below).
  if (view && (!active || (view.slot == null && !active.view))) {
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
  const askedHome = asked?.id === TOOLS_HOME;
  const openAsked = useEffectEvent(
    (ask: ToolsViewRequest, item: ChromeToolsItem | null, at: HTMLElement) => {
      takeToolsView(ask);
      // Hung from the pinned button it was asked from (FM13), else from Tools' own.
      const from = ask.from?.isConnected ? ask.from : null;
      setHungFrom(from);
      setOpen(true);
      if (item) openTool(item, from ?? at);
      else {
        // Its home screen (Choose Pinned Tools…): the list, whatever was open.
        if (view?.slot != null) closeDialogSlot(view.slot);
        setStep(null);
        setView(null);
        setNav('fade');
      }
    },
  );
  useEffect(() => {
    if (!asked) return;
    if (requestStale(asked)) {
      takeToolsView(asked);
      return;
    }
    if ((!askedItem && !askedHome) || !anchor) return;
    // Opened as the ask's own callback, after this commit, as a press on its row would be.
    let live = true;
    queueMicrotask(() => {
      if (live) openAsked(asked, askedItem ?? null, anchor);
    });
    return () => {
      live = false;
    };
  }, [asked, askedItem, askedHome, anchor]);
  // What Tools has open, for the pinned bar (its button pressed while Tools is open at its tool from it).
  const closeLatest = useLatest(closeAll);
  const closeFromBar = useCallback(() => closeLatest.current(), [closeLatest]);
  const openId = open ? (view?.id ?? null) : null;
  const openFrom = open ? hungFrom : null;
  useEffect(() => {
    setToolsOpenState(openId ? { id: openId, from: openFrom, close: closeFromBar } : null);
  }, [openId, openFrom, closeFromBar]);
  useEffect(() => () => setToolsOpenState(null), []);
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
  // The icons as a grid: left and right one icon, up and down a row, Home and End to the ends.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // The icons as laid out: each category's tools in rows (four, three in a drawer), a category starting a new row.
    const rows = [
      ...(grid.current?.querySelectorAll<HTMLElement>('[data-tools-category]') ?? []),
    ].flatMap((category) => {
      const items = [...category.querySelectorAll<HTMLButtonElement>('[data-tools-item]')];
      const cols = Number(category.dataset.toolsColumns) || TOOLS_COLUMNS;
      return Array.from({ length: Math.ceil(items.length / cols) }, (_, r) =>
        items.slice(r * cols, (r + 1) * cols),
      );
    });
    const cards = rows.flat();
    const at = cards.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const row = rows.findIndex((r) => r.includes(cards[at]!));
    const col = rows[row]!.indexOf(cards[at]!);
    // Up and down: the icon above or below, in its column, or the row's last where that row is shorter.
    const vertical = (r: number) => {
      const target = rows[r];
      return target ? cards.indexOf(target[Math.min(col, target.length - 1)]!) : -1;
    };
    const to =
      e.key === 'ArrowLeft'
        ? at - 1
        : e.key === 'ArrowRight'
          ? at + 1
          : e.key === 'ArrowUp'
            ? vertical(row - 1)
            : e.key === 'ArrowDown'
              ? vertical(row + 1)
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
  // One icon with its short name under it; no hover card (Thomas, 2026-12-10). Its full name and line are its accessible
  // name and description.
  const icon = (item: ChromeToolsItem) => {
    // Its count on the corner (read after its line, so it is spoken with the icon), else any other mark.
    const counted = item.count && toolCountText(item.count) !== null ? item.count : null;
    const countId = `${titleId}-count-${item.id}`;
    const mark = counted ? <ToolCountBadge count={counted} id={countId} /> : item.aside;
    const pinned = pins?.isPinned(item.id) ?? false;
    return (
      // The tile and its pin, siblings in one cell: the pin shows while either is hovered or focused (FM13).
      <div key={item.id} className="group/tile relative min-w-0">
        <button
          type="button"
          data-tools-item={item.id}
          data-tools-group={item.group}
          aria-label={item.label}
          aria-describedby={`${titleId}-line-${item.id}${counted ? ` ${countId}` : ''}`}
          className={TILE}
          onClick={() => press(item)}
        >
          {/* A tool that needs signing in or syncing first is a little dim: a press still opens what it needs. */}
          <span
            data-tools-gated={item.badges?.length ? '' : undefined}
            className={`${ICON} ${item.badges?.length ? 'opacity-55' : ''}`}
          >
            <span aria-hidden className="flex">
              {item.icon}
            </span>
            {mark ? (
              <span
                data-tools-aside=""
                className="absolute -right-2 -top-2 flex rounded-full ring-2 ring-white dark:ring-slate-900"
              >
                {mark}
              </span>
            ) : null}
          </span>
          <span className={NAME}>{toolShortLabel(item)}</span>
        </button>
        {pins ? (
          <ToolPinButton
            name={toolName(item.label)}
            pinned={pinned}
            onToggle={() => {
              pins.setPinned(item, !pinned);
              setSaid(`${toolName(item.label)} ${pinned ? 'unpinned' : 'pinned'}`);
            }}
          />
        ) : null}
        {/* Its line, for a screen reader only: nothing shows on hover (no hover card). */}
        <span id={`${titleId}-line-${item.id}`} className="sr-only">
          {item.description}
        </span>
      </div>
    );
  };
  // Every tool in its category, the categories in order (Find first), each category's groups in TOOL_GROUPS order;
  // a category with no tool here is left out.
  const categories = TOOL_CATEGORIES.map((c) => ({
    ...c,
    tools: TOOL_GROUPS.filter((g) => c.groups.includes(g.id)).flatMap((g) =>
      shown.filter((i) => i.group === g.id).sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)),
    ),
  })).filter((c) => c.tools.length > 0);
  const headed = categories.length > 1;
  // One width for the list and every tool inside it, so stepping in and out never moves the popover's sides.
  const width = TOOLS_WIDTH_PX;
  // Escape steps back a level (the tool's dialog asked first), then closes from the list.
  const onEscape = () => {
    if (!view) return false;
    if (step) step.back();
    else if (claimed) claimed.escape();
    else toList();
    return true;
  };
  return (
    <>
      <button
        ref={setAnchor}
        type="button"
        onClick={() => {
          if (open) closeAll();
          else {
            setHungFrom(null);
            setOpen(true);
          }
        }}
        aria-label={name}
        hidden={headless}
        aria-haspopup="dialog"
        // Open from its own button only: a tool opened from its pinned button lights that button, not this one.
        aria-expanded={open && !hungFrom?.isConnected}
        data-tools-button=""
        className={`${labelled ? `${CHROME_BTN} ${CHROME_BTN_LABELLED}` : CHROME_BTN} ${
          open && !hungFrom?.isConnected
            ? 'bg-slate-200 text-slate-900 dark:bg-slate-800 dark:text-white'
            : ''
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
          anchor={hungFrom?.isConnected ? hungFrom : anchor}
          name={active ? `Tools, ${active.label}` : 'Tools'}
          width={width}
          onClose={closeAll}
          // Out of sight while a tool steps aside, and while one opened straight at is still drawing (useToolReveal).
          hidden={(!!view && !!active?.stepAside) || held}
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
            <ViewTransition default="none" update={TOOLS_SWAP_UPDATE}>
              <div
                ref={popoverRef}
                data-tools-popover=""
                // The list is its icons' height (Thomas, 2026-12-09), and each tool the height its body needs (2026-12-18).
                // A phone's drawer keeps its own floor and its 85% cap.
                className={`relative flex max-h-[inherit] flex-1 flex-col [border-radius:inherit] [color-scheme:light] dark:[color-scheme:dark] ${
                  view && sheet ? 'min-h-[min(500px,calc(100dvh-2rem))]' : ''
                }`}
                style={HERO_TOKEN_STYLE}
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
                  {...(step && active ? { backLabel: `Back to ${active.label}` } : {})}
                />
                {/* Going into a tool slides it in from the right, as a phone opens a menu; back slides the list in from the
              left. The height eases between them (never under the list's floor), and scrolls past the room there is. */}
                <AnimatedHeightBox
                  viewKey={view && active ? `${view.id}:${view.slot ?? 'view'}` : 'list'}
                  enter={nav}
                  maxPx={bodyMax ?? undefined}
                  // A tool loading in steps never shrinks and grows back (owner, 2026-11-17, asked three times).
                  settle
                  // The height snaps between the list and a tool, never eases (Thomas, 2026-12-18).
                  still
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
                      // Every tool takes only the height its body needs, however it was opened, never the list's or one shared
                      // height (Thomas, 2026-12-18). A phone's drawer keeps the list's floor.
                      floorPx={sheet ? listPx : null}
                      fit={!sheet}
                      waiting={waiting}
                      slotRef={view.slot != null ? slotRef : undefined}
                    >
                      {active.view?.({ back: toList, close: shut, sheet, nest: setStep })}
                    </ToolsView>
                  ) : (
                    <div
                      ref={grid}
                      onKeyDown={onKeyDown}
                      data-tools-home=""
                      // A drawer scrolls the home screen past its room.
                      className={`flex flex-col ${sheet ? 'min-h-0 overflow-y-auto overscroll-contain' : ''}`}
                    >
                      <div
                        role="group"
                        aria-label={TOOLS_TITLE}
                        data-tools-grid=""
                        className="flex flex-col gap-2.5 px-3 pb-3 pt-4"
                      >
                        {categories.map((c, at) => (
                          <div
                            key={c.id}
                            role="group"
                            aria-label={headed ? c.title : undefined}
                            data-tools-category={c.id}
                            data-tools-columns={sheet ? TOOLS_SHEET_COLUMNS : TOOLS_COLUMNS}
                            className={`grid ${sheet ? 'grid-cols-3' : 'grid-cols-4'} gap-x-1 gap-y-3 ${headed ? `${CATEGORY_PANEL} ${CATEGORY_TINTS[at] ?? ''}` : ''}`}
                          >
                            {headed ? (
                              <h3 aria-hidden className={CATEGORY_HEADING}>
                                {c.title}
                              </h3>
                            ) : null}
                            {c.tools.map((item) => icon(item))}
                          </div>
                        ))}
                      </div>
                      {pins && !headless && app ? (
                        <ToolPinLine itemNoun={APP_ITEMS[app].noun.toLowerCase()} />
                      ) : null}
                    </div>
                  )}
                </AnimatedHeightBox>
                {/* Help and the close in the band's top right, one pill (close-button.md "Help and the close, one
              well"), on the list and on a tool alike: Help the open tool's article, or Tools' on the list. The 44px
              pill centres on the 100px band's row (top-7) and keeps its inset (right-4, sm:right-6), as a hero
              header's does. Last in the DOM, so opening focuses the first tool (or the band's back button). */}
                <div className="absolute right-4 top-7 sm:right-6">
                  <HeaderCloseWell
                    help={(view && active?.help) || workbenchHelp('tools')}
                    onClose={shut}
                  />
                </div>
              </div>
            </ViewTransition>
          )}
        </PopoverOrSheet>
      ) : null}
      {/* A gated tool's Sign In screen, the full modal (sync-and-sign-in-screens.md "From Tools"). */}
      {headless ? null : <GateDoor />}
    </>
  );
}
