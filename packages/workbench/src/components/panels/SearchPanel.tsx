'use client';

import { fileHref } from '@liveworkspace/explorer/files';
import { appLabel, everyAppResults, useItemSearch } from '@liveworkspace/explorer/item-search';
import { useBlogSearch } from '@liveworkspace/explorer/blog-search';
import type { IconPrim } from '@liveworkspace/icons';
import { type App, type IndexClient, isApp, type ItemApp } from '@liveworkspace/index-client';
import {
  CloseIcon,
  isComposingKey,
  NoMatches,
  SearchIcon,
  useEscape,
  useFocusTrap,
} from '@liveworkspace/ui';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useModalGuard } from '../../hooks/ui/useModalGuard';
import type {
  BlogSearchItem,
  CommandSearchItem,
  EditorSearchItem,
  HelpSearchItem,
  PaletteSearchItem,
  SettingSearchItem,
} from '../../lib/editor-search/types';
import { ThisBrowserPill } from '../primitives/ThisBrowserPill';
import type { SearchLeadGroup, SearchLeadItem } from './search-lead-group';
import { SearchLeadRows } from './SearchLeadRows';
import type {
  SearchPanelDocument,
  SearchPanelFolder,
  SearchPanelShared,
  SearchPanelTeam,
  SearchPanelTeamDocument,
  SearchPanelTeamFolder,
} from './search-panel-sources';
import { SearchResultIcon } from './search-result-icon';

// Global search panel: triggered from a footer button, blurs the
// canvas behind it, pops up near the top-centre. The scope is
// contextual (each product's docs/specs/008-canvas/canvas-and-palette.md "Search panel"):
//   - Always: documents (user's list) + folders.
//   - When supplied: "Shared with you" documents + teams (docs/specs/013-workspace/teams.md).
//   - When inside a document: also tabs + elements on the current
//     document (table text matches by cell).
// Selection navigates to the right surface (open the document /
// switch tabs / select the element / jump to the team). Esc +
// outside-click close; Enter on the first match picks it.

export type SearchPanelProps<Tab, Add, Door, Own = never> = {
  items: SearchPanelDocument[];
  folders: SearchPanelFolder[];
  // Documents shared with the current owner. Optional so surfaces
  // without the list (or guests with an empty one) can omit it.
  shared?: SearchPanelShared[];
  // Teams the signed-in user belongs to (docs/specs/013-workspace/teams.md). Optional: guests
  // have none.
  teams?: SearchPanelTeam[];
  // Team-library folders (docs/specs/013-workspace/team-shared-documents.md), rendered in the Teams group with
  // an "in <team>" suffix. Optional: guests have none.
  teamFolders?: SearchPanelTeamFolder[];
  // Team-library documents (docs/specs/013-workspace/team-shared-documents.md), also in the Teams group with an
  // "in <team>" suffix. Optional: guests have none.
  teamItems?: SearchPanelTeamDocument[];
  // When the user is inside a document editor these provide the
  // tab + element scope. Omitted on routes (e.g. the dashboard)
  // where only documents + folders should match.
  tabs?: Tab[];
  // Tab id where the element matches' active state should apply
  // (the current tab, so the user knows whether a hit is on
  // their current view).
  currentTabId?: string;
  onSelectItem: (id: string) => void;
  // Receives the document id AND its share code: a non-owner can only
  // open the document on the visitor URL the code builds.
  onSelectShared?: (id: string, shareCode: string) => void;
  onSelectFolder?: (id: string) => void;
  onSelectTeam?: (id: string) => void;
  // A team-library folder pick: receives the team AND folder ids so
  // the host can land on the team page with that folder open.
  onSelectTeamFolder?: (teamId: string, folderId: string) => void;
  onSelectTab?: (tabId: string) => void;
  // Receives the tab id AND element id when the user picks an
  // element match. The host route is responsible for switching
  // tabs + selecting the element.
  onSelectElement?: (tabId: string, elementId: string) => void;
  // Editor-only: the palette catalogue to surface as "Add to canvas"
  // results, plus the handler that adds the picked one (it arms the same
  // placement gesture the palette uses, then the panel closes).
  paletteItems?: PaletteSearchItem<Add>[];
  onAddPaletteItem?: (add: Add) => void;
  // The help-centre catalogue surfaced as "Help" results. Passed by both the
  // editor and the Explorer (help is global); picking one opens the article
  // in a new tab.
  helpItems?: HelpSearchItem[];
  // The settings catalogue (docs/specs/007-editor/user-preferences.md), and what to do when one is picked:
  // open the Settings dialog on that row. Surfaces without a Settings
  // dialog to open simply omit both and get no Settings group.
  settingItems?: SettingSearchItem[];
  onSelectSetting?: (categoryId: string, rowKey: string) => void;
  // Editor-only: the contextual command catalogue (delete / lock / rotate /
  // share / rename / ...) surfaced as "Actions" results, plus the dispatcher
  // that runs the picked command's id. The editor builds the list selection-
  // aware (useEditorCommands); view-only sessions get the view-safe subset
  // (zen / fit / export) rather than nothing.
  commandItems?: CommandSearchItem[];
  onRunCommand?: (id: string) => void;
  // Every app's work (Work Tracker #63): the index the panel asks, once the typing pauses, for what the person can
  // open in any app, listed under Every App with each app's mark; and what to do when one is picked (open it in its
  // own app). Without it the panel finds only what its host lists.
  workspace?: { client: IndexClient };
  onSelectWorkspaceItem?: (item: { id: string; app: App; sharedVia: string | null }) => void;
  // Lists matching liveworkspace Blog articles, last (liveworkspace/docs/specs/010-site/site.md "Searching the Blog").
  searchBlog?: boolean;
  // Ask from Search (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): the signed-in account the app's Ask
  // route asks as (null for a guest, who is told to sign in), or a door of the host's own. Without it the panel has
  // no Ask AI mode.
  askAi?: { accountId: string | null } | { door: Door } | undefined;
  // The host's own group, always first (This Knowledgebase), and the field's text as it changes, which the host
  // searches by itself (search-lead-group.ts).
  lead?: SearchLeadGroup | undefined;
  onQueryChange?: (query: string) => void;
  // What only this editor finds (liveplanner's cards), handed to its own search, and a pick of a kind only it makes.
  own?: Own | undefined;
  onSelectOwn?: (item: { kind: string }) => void;
  onClose: () => void;
};

// How many the index is asked for: more than the group shows, since this app's own files (listed above) come back
// too and are left out.
const EVERY_APP_ASK = 24;
const NO_LEAD_ITEMS: readonly SearchLeadItem[] = [];

/** A row as an editor's search makes it: a shared kind, its own kind of file, or a kind only it finds. */
type PanelItem = { kind: string; id?: string };
type PanelGroup<Item> = { key: string; label: string; items: readonly Item[] };

/** Ask from Search as the panel reads it (@liveworkspace/ask/editor-panel-ask makes it). */
export type PanelAskState = {
  on: boolean;
  mode: 'search' | 'ask';
  rowLit: boolean;
  announcement: string;
  keyDown: (e: KeyboardEvent<HTMLElement>, atTop: boolean) => boolean;
  field: (base: {
    label: string;
    placeholder: string;
    controls: string;
    expanded: boolean;
    activeDescendant: string | undefined;
  }) => object;
};
export type PanelAskInput<Item, Door> = {
  askAi: { accountId: string | null } | { door: Door } | undefined;
  query: string;
  count: number;
  library: { kind: string; noun: string };
  /** What the panel's search shows for some words, its palette adds left out. */
  results: (words: string) => readonly PanelGroup<Item>[];
  client: IndexClient | null;
  onSelect: (item: Item) => void;
};
export type PanelAsk<Ask extends PanelAskState, Door> = {
  useAsk: <Item extends PanelItem>(input: PanelAskInput<Item, Door>) => Ask;
  Lead: ComponentType<{ ask: Ask; icon: ReactNode }>;
  Row: ComponentType<{ ask: Ask; dense?: boolean }>;
  Toggle: ComponentType<{ ask: Ask }>;
  Body: ComponentType<{ ask: Ask; dense?: boolean }>;
};

/** What the panel hands an editor's own search. */
export type PanelSearchInput<Tab, Add, Own> = Pick<
  SearchPanelProps<Tab, Add, never, Own>,
  | 'items'
  | 'folders'
  | 'shared'
  | 'teams'
  | 'teamFolders'
  | 'teamItems'
  | 'tabs'
  | 'currentTabId'
  | 'own'
  | 'commandItems'
  | 'helpItems'
  | 'settingItems'
  | 'paletteItems'
> & {
  query: string;
  workspaceItems?:
    readonly { id: string; title: string; app: ItemApp; sharedVia: string | null }[] | undefined;
  blogItems?: readonly BlogSearchItem[] | undefined;
};

export type SearchPanelDeps<Tab, Add, Own, Item, Ask extends PanelAskState, Door> = {
  buildResults: (input: PanelSearchInput<Tab, Add, Own>) => readonly PanelGroup<Item>[];
  /** The result kind of the editor's own files (`document`), and their icon. */
  itemKind: string;
  ItemIcon: ComponentType<{ size: number }>;
  /** The icons of the kinds only this editor finds. */
  ownIcons?: Record<string, readonly IconPrim[] | ComponentType<{ size: number }>>;
  /** What such a row says before its name and after it. */
  rowLead?: (item: Item) => ReactNode;
  rowTrail?: (item: Item) => ReactNode;
  words: {
    /** What Ask from Search calls the editor's own files. */
    askNoun: string;
    /** The field's hint and what an empty search names, with an item open and outside one. */
    placeholder: { inItem: string; outside: string };
    searched: { inItem: string; outside: string };
  };
  events: {
    opened: () => void;
    searched: () => void;
    helpOpened: (leaf: string) => void;
    selected: (type: string) => void;
    leadSelected?: () => void;
  };
  ask: PanelAsk<Ask, Door>;
  /** Drawn over the whole page, not only over what holds it. */
  overPage: boolean;
};

// The editor's own kind of file while a row is read, whatever its search calls it.
const ITEM = 'item';

const titleCaseType = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

/** The search panel, made once per editor at module scope. */
export function createSearchPanel<
  Tab,
  Add,
  Own,
  Item extends PanelItem,
  Ask extends PanelAskState,
  Door,
>({
  buildResults,
  itemKind,
  ItemIcon,
  ownIcons,
  rowLead,
  rowTrail,
  words,
  events,
  ask: askAiMode,
  overPage,
}: SearchPanelDeps<Tab, Add, Own, Item, Ask, Door>) {
  const read = (item: PanelItem) =>
    (item.kind === itemKind ? { ...item, kind: ITEM } : item) as EditorSearchItem<
      typeof ITEM,
      string,
      Add
    >;

  function SearchPanel({
    items,
    folders,
    shared,
    teams,
    teamFolders,
    teamItems,
    tabs,
    currentTabId,
    onSelectItem,
    onSelectShared,
    onSelectFolder,
    onSelectTeam,
    onSelectTeamFolder,
    onSelectTab,
    onSelectElement,
    paletteItems,
    onAddPaletteItem,
    helpItems,
    settingItems,
    onSelectSetting,
    commandItems,
    onRunCommand,
    workspace,
    lead,
    onQueryChange,
    onSelectWorkspaceItem,
    searchBlog = false,
    askAi,
    own,
    onSelectOwn,
    onClose,
  }: SearchPanelProps<Tab, Add, Door, Own>) {
    const [query, setQuery] = useState('');
    // Every app's finds for what is typed now: the index's answer for an older query is never shown.
    const trimmed = query.trim();
    const found = useItemSearch(workspace?.client ?? null, null, trimmed, EVERY_APP_ASK);
    const workspaceItems = useMemo(() => {
      if (!found || found.q !== trimmed) return undefined;
      const shown = new Set<string>();
      for (const d of items) shown.add(d.id);
      for (const d of shared ?? []) shown.add(d.id);
      for (const d of teamItems ?? []) shown.add(d.id);
      return everyAppResults(found.items, shown);
    }, [found, trimmed, items, shared, teamItems]);
    const { results: blogItems, pending: blogPending } = useBlogSearch(searchBlog, trimmed);
    const inputRef = useRef<HTMLInputElement>(null);
    const searchedRef = useRef(false);
    const openedRef = useRef(false);
    // A modal: Tab stays inside it, and closing hands focus back to what opened it (the Search button), not the page.
    // Declared before the field's focus below, so it records the opener rather than the field.
    const panelRef = useRef<HTMLDivElement>(null);
    useFocusTrap(panelRef);
    // The field is a combobox over the results' listbox: the highlight the arrow keys move is its active option, so a
    // screen reader follows it (it saw nothing as the highlight moved).
    const listId = useId();
    const optionId = (idx: number) => `${listId}-${idx}`;

    useEffect(() => {
      inputRef.current?.focus();
      // Guard so React strict mode's dev-only effect double-invoke
      // doesn't double-emit Search / Opened. Focus is idempotent so
      // it stays outside the guard.
      if (openedRef.current) return;
      openedRef.current = true;
      events.opened();
    }, []);

    // A full-screen modal that does not use the Dialog shell, so it registers with the modal guard itself: the
    // canvas shortcuts behind it go quiet and the tours wait for it (each product's editor tour spec).
    useModalGuard(true);

    // Esc closes. Capture phase + stopPropagation so the modal owns
    // the key even when the editor's global shortcuts are listening.
    useEscape(onClose, { capture: true, stopPropagation: true });

    // The arrival cascade is for the panel OPENING, not for typing.
    // Results re-mount on every keystroke, so leaving the class on would
    // slide the whole list on each character: motion fighting the thing
    // it decorates, and it would make fast typing feel laggy. The panel
    // mounts when it opens, so this window starts there and closes once
    // the cascade has played out.
    const [cascade, setCascade] = useState(true);
    useEffect(() => {
      const timer = setTimeout(() => setCascade(false), 900);
      return () => clearTimeout(timer);
    }, []);

    // What the panel lists, whatever is typed: its search and Ask from Search read the same.
    const scope = useMemo(
      () => ({
        items,
        folders,
        shared,
        teams,
        teamFolders,
        teamItems,
        tabs,
        currentTabId,
        own,
        commandItems,
        helpItems,
        settingItems,
      }),
      [
        items,
        folders,
        shared,
        teams,
        teamFolders,
        teamItems,
        tabs,
        currentTabId,
        own,
        commandItems,
        helpItems,
        settingItems,
      ],
    );
    const groups = useMemo(
      () => buildResults({ ...scope, query, paletteItems, workspaceItems, blogItems }),
      [scope, query, paletteItems, workspaceItems, blogItems],
    );

    const flatItems = useMemo(() => groups.flatMap((g) => g.items), [groups]);
    // The lead group's rows come first in the order the arrow keys walk.
    const leadItems = lead?.items ?? NO_LEAD_ITEMS;
    const leadCount = leadItems.length;
    const total = leadCount + flatItems.length;
    const [activeIndex, setActiveIndex] = useState(0);
    // A list that grows shorter under the highlight (results going, a host's own group answering later) brings it back
    // to the last row, never past the end.
    if (activeIndex > 0 && activeIndex >= total) setActiveIndex(Math.max(0, total - 1));

    // Reset highlight when the query changes, during render.
    const [highlightedFor, setHighlightedFor] = useState(query);
    if (query !== highlightedFor) {
      setHighlightedFor(query);
      setActiveIndex(0);
    }

    const handleSelect = (picked: Item) => {
      const item = read(picked);
      // Help opens the article in a new tab and records the SAME per-article
      // UI/Opened telemetry every other help link fires (keyed by the article
      // leaf), so help analytics are unified regardless of entry point.
      if (item.kind === 'help') {
        window.open(item.href, '_blank', 'noopener,noreferrer');
        events.helpOpened(item.leaf);
        onClose();
        return;
      }
      // A blog article opens as a help article does; it lives on liveworkspace.app.
      if (item.kind === 'blog') {
        window.open(item.href, '_blank', 'noopener,noreferrer');
        events.selected('Blog');
        onClose();
        return;
      }
      if (item.kind === 'setting' && onSelectSetting) {
        onSelectSetting(item.categoryId, item.rowKey);
        events.selected('Setting');
        onClose();
        return;
      }
      if (item.kind === ITEM) onSelectItem(item.id);
      else if (item.kind === 'shared' && onSelectShared) onSelectShared(item.id, item.shareCode);
      else if (item.kind === 'folder' && item.team && onSelectTeamFolder)
        onSelectTeamFolder(item.team.id, item.id);
      else if (item.kind === 'folder' && !item.team && onSelectFolder) onSelectFolder(item.id);
      else if (item.kind === 'team' && onSelectTeam) onSelectTeam(item.id);
      else if (item.kind === 'tab' && onSelectTab) onSelectTab(item.id);
      else if (item.kind === 'element' && onSelectElement)
        onSelectElement(item.tabId, item.elementId);
      else if (item.kind === 'palette' && onAddPaletteItem) onAddPaletteItem(item.add);
      else if (item.kind === 'command' && onRunCommand) onRunCommand(item.id);
      else if (item.kind === 'workspace') {
        const { app } = item;
        // A file opens on its own page, in a tab of its own, so what is open here stays.
        if (!isApp(app)) window.open(fileHref(item), '_blank', 'noopener');
        else onSelectWorkspaceItem?.({ ...item, app });
      } else onSelectOwn?.(picked);
      events.selected(titleCaseType(picked.kind));
      onClose();
    };

    const selectLead = (item: SearchLeadItem) => {
      events.leadSelected?.();
      onClose();
      item.onSelect();
    };

    // Ask from Search (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): what the AI may look through is what
    // this panel's search could show for each of the question's words, its palette adds left out.
    const ask = askAiMode.useAsk({
      askAi,
      query,
      count: total,
      library: { kind: itemKind, noun: words.askNoun },
      results: (asked) => buildResults({ ...scope, query: asked }),
      client: workspace?.client ?? null,
      onSelect: handleSelect,
    });

    const handleInputKey = (e: KeyboardEvent) => {
      // A key Ask AI took (in the capture phase, below) is done with.
      if (isComposingKey(e) || e.defaultPrevented) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex((i) => Math.min(total - 1, i + 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Enter') {
        const leadItem = leadItems[activeIndex];
        if (leadItem) {
          e.preventDefault();
          selectLead(leadItem);
          return;
        }
        const item = flatItems[activeIndex - leadCount];
        if (item) {
          e.preventDefault();
          handleSelect(item);
        }
      }
    };

    // Over whatever shows, Ask and Insights included (they stand over the canvas): drawn at the body's level.
    const panel = (
      <div
        onPointerDown={(e) => {
          // Outside-click closes (any click on the backdrop, not
          // inside the panel itself).
          if (e.target === e.currentTarget) onClose();
        }}
        className={`${overPage ? 'fixed' : 'absolute'} inset-0 z-[var(--z-modal)] flex items-start justify-center bg-slate-900/30 px-4 pt-[12vh] backdrop-blur-sm dark:bg-slate-950/50`}
      >
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="Search"
          tabIndex={-1}
          className="flex w-[34rem] max-w-full animate-fly-up-in flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl shadow-slate-900/20 outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 dark:border-slate-800">
            <askAiMode.Lead ask={ask} icon={<SearchIcon />} />
            <input
              ref={inputRef}
              value={query}
              onChange={(e) => {
                const next = e.target.value;
                setQuery(next);
                onQueryChange?.(next);
                if (!searchedRef.current && next.trim()) {
                  searchedRef.current = true;
                  events.searched();
                }
              }}
              onKeyDown={handleInputKey}
              // Ask AI's keys first, Tab among them, before the focus trap hears it (ask.md "Ask from Search").
              onKeyDownCapture={(e) => {
                if (!isComposingKey(e)) ask.keyDown(e, activeIndex === 0);
              }}
              role="combobox"
              aria-autocomplete="list"
              {...ask.field({
                label: 'Search',
                placeholder: tabs ? words.placeholder.inItem : words.placeholder.outside,
                controls: listId,
                expanded: total > 0,
                activeDescendant: total > 0 ? optionId(activeIndex) : undefined,
              })}
              className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-400"
            />
            <askAiMode.Toggle ask={ask} />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="relative touch-target -mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            >
              {/* The key that closes it, on a keyboard's screen; a touch screen has no Esc, so it shows a plain ×. */}
              <kbd className="text-[10px] font-medium pointer-coarse:hidden">Esc</kbd>
              <CloseIcon size={14} aria-hidden className="hidden pointer-coarse:block" />
            </button>
          </div>
          {/* How many it found, said once the reader pauses on a query. */}
          <p aria-live="polite" className="sr-only">
            {ask.mode === 'search'
              ? query.trim() && !(blogPending && total === 0)
                ? `${total} ${total === 1 ? 'result' : 'results'}`
                : ''
              : ''}
          </p>
          <p aria-live="polite" className="sr-only">
            {ask.announcement}
          </p>
          {ask.mode === 'ask' ? (
            <div className="max-h-[60vh] overflow-y-auto py-1">
              <askAiMode.Body ask={ask} dense />
            </div>
          ) : null}
          <div
            id={listId}
            role="listbox"
            aria-label="Results"
            hidden={ask.mode === 'ask'}
            className="max-h-[60vh] overflow-y-auto py-1"
          >
            <askAiMode.Row ask={ask} dense />
            {lead ? (
              <SearchLeadRows
                lead={lead}
                activeIndex={activeIndex}
                rowLit={ask.rowLit}
                optionId={optionId}
                onSelect={selectLead}
                onPoint={setActiveIndex}
              />
            ) : null}
            {groups.length === 0 && lead ? null : groups.length === 0 ? (
              query.trim() && blogPending ? (
                <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  Searching…
                </p>
              ) : query.trim() ? (
                // The shared empty state (docs/specs/004-interface-design/empty-states.md), naming what is searched.
                <NoMatches
                  size="regular"
                  className="py-6"
                  things={tabs ? words.searched.inItem : words.searched.outside}
                  query={query}
                  onClear={() => {
                    setQuery('');
                    onQueryChange?.('');
                  }}
                />
              ) : (
                <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  {ask.on
                    ? 'Start typing to search, or type a question and press Tab to ask AI.'
                    : 'Start typing to search.'}
                </p>
              )
            ) : (
              groups.map((group) => {
                const baseIndex = flatItems.findIndex((f) => f === group.items[0]);
                return (
                  <div
                    key={group.key}
                    role="group"
                    aria-label={group.label}
                    className={cascade ? 'lvd-cascade' : undefined}
                  >
                    <p
                      aria-hidden
                      className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
                    >
                      {group.label}
                    </p>
                    {group.items.map((row, i) => {
                      const item = read(row);
                      const idx = leadCount + baseIndex + i;
                      const active = idx === activeIndex && !ask.rowLit;
                      return (
                        <button
                          key={
                            item.kind === 'element' ? `${item.tabId}:${item.elementId}` : item.id
                          }
                          id={optionId(idx)}
                          type="button"
                          role="option"
                          aria-selected={active}
                          tabIndex={-1}
                          onClick={() => handleSelect(row)}
                          onMouseEnter={() => setActiveIndex(idx)}
                          className={
                            active
                              ? 'flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs bg-brand-100 text-brand-800 dark:bg-brand-500/15 dark:text-brand-100'
                              : 'flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs text-slate-700 hover:bg-slate-50 dark:text-slate-200 dark:hover:bg-slate-800'
                          }
                        >
                          <SearchResultIcon
                            item={row}
                            itemKind={itemKind}
                            ItemIcon={ItemIcon}
                            own={ownIcons}
                          />
                          {rowLead?.(row)}
                          <span className="min-w-0 flex-1 truncate">
                            {item.kind === 'element' ? item.label : item.name}
                          </span>
                          {/* A plain label: a link cannot sit inside this result button. */}
                          {item.kind === ITEM && item.localOnly ? (
                            <ThisBrowserPill asLabel />
                          ) : null}
                          {item.kind === 'element' ? (
                            <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">
                              on {item.tabName}
                            </span>
                          ) : null}
                          {rowTrail?.(row)}
                          {/* Which Settings category it lives in: "Theme" alone
                            does not say where picking it will land you, and
                            two settings can read alike out of context. */}
                          {item.kind === 'setting' ? (
                            <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">
                              in {item.categoryLabel}
                            </span>
                          ) : null}
                          {(item.kind === 'folder' || item.kind === ITEM) && item.team ? (
                            <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">
                              in {item.team.name}
                            </span>
                          ) : null}
                          {/* Which app it opens in: the app's name in its colour (its deep shade on light, its
                            accent on dark), beside its logo. */}
                          {item.kind === 'workspace' ? <AppWord app={item.app} /> : null}
                          {/* The blog's word on each article, so none passes for help or a file. */}
                          {item.kind === 'blog' && item.id !== 'blog:all' ? (
                            <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">
                              Blog
                            </span>
                          ) : null}
                          {item.kind === 'tab' && item.isCurrent ? (
                            <span className="shrink-0 text-[10px] text-slate-500 dark:text-slate-400">
                              current
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    );
    return overPage ? createPortal(panel, document.body) : panel;
  }

  return SearchPanel;
}

/** The app a result from every app opens in, by name in the app's own colour. */
function AppWord({ app }: { app: ItemApp }) {
  const { name, accent, deep } = appLabel(app);
  return (
    <span
      style={{ '--app-deep': deep, '--app-accent': accent } as CSSProperties}
      className="shrink-0 text-[10px] font-semibold text-[var(--app-deep)] dark:text-[var(--app-accent)]"
    >
      {name}
    </span>
  );
}
