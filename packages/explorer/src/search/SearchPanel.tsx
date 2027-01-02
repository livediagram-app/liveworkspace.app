'use client';

// The Search panel (README.md "Search panel"; liveworkspace/docs/specs/010-site/site.md "The Explorer", Search): one field over
// the person's items, folders and teams and the host's own entries (help articles, settings), as livediagram's
// Explorer had it. Its own entry point (`@liveworkspace/explorer/search-panel`), so a host loads it only when it
// first opens. Items come from the index's `search` view once the typing pauses, the request before cancelled;
// folders are read once per opening (the first page); every group shows at most SEARCH_GROUP_MAX.

import { hrefOf } from '../files/href';
import { ItemMark } from '../files/FileSign';
import { useSpacesHere } from '@liveworkspace/ui/own-space';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  type App,
  type Folder,
  type IndexClient,
  type Item,
  isApp,
} from '@liveworkspace/index-client';
import { APP_ITEMS, isAppName } from '@liveworkspace/sites';
import { isComposingKey } from '@liveworkspace/ui';
import { Dialog } from '../ui/Dialog';
import {
  BlogIcon,
  CloseIcon,
  FolderOutlineIcon,
  HelpMarkIcon,
  ItemIcon,
  SearchIcon,
  SettingsGlyphIcon,
  TeamIcon,
} from '../ui/icons';
import { DEFAULT_BASE_PATH, explorerPath, ownSpaceView, teamFilesView } from '../views';
import type { ItemHref, RenderAppLogo, TeamRef } from '../types';
import { matchAll, queryWords, SEARCH_GROUP_MAX } from './match';
import { useBlogSearch } from './useBlogSearch';
import { useItemSearch } from './useItemSearch';
import { quoted } from '../quoted';
import { archivedAskHref } from '../explorer/useArchivedAsk';
import { releaseSearchHold, takeSearchSeed } from './handoff';

/** A host's own result: a help article or a settings section. */
export type SearchEntry = {
  id: string;
  group: 'help' | 'settings';
  label: string;
  /** Said after the label, quieter (the settings page it is on, say); matched too. */
  hint?: string;
  href: string;
  /** Opens in a new tab (help). */
  newTab?: boolean;
};

/** A host's step for the words typed, listed under More after every other group (All Results, Filter This List). */
export type SearchMore = { id: string; label: string; href: string };

/** Something the panel's search could show, as Ask from Search hands it to the AI (liveworkspace/docs/specs/020-ask/
 *  ask.md "Ask from Search"): what it is, its name, where it is, and how it opens. */
export type SearchAskResult = {
  key: string;
  label: string;
  kind: string;
  hint?: string;
  open: () => void;
};

/** What the panel draws of a host's Ask AI mode, and the keys and field it hands it. */
export type SearchPanelAskView = {
  mode: 'search' | 'ask';
  /** The Ask AI row holds the highlight: the panel's own result is not lit. */
  rowLit: boolean;
  announcement: string;
  keyDown: (e: KeyboardEvent<HTMLElement>, atTop: boolean) => boolean;
  field: (base: {
    label: string;
    placeholder: string;
    controls: string;
    expanded: boolean;
    activeDescendant: string | undefined;
  }) => Record<string, string | boolean | undefined>;
  lead: (icon: ReactNode) => ReactNode;
  row: ReactNode;
  toggle: ReactNode;
  body: ReactNode;
};

/** A host's Ask AI mode (the site's, over its app's Ask route), called as a hook with the panel's words, how many
 *  results it shows, and what its search could show for any words. The same function for the panel's life. */
export type SearchPanelAskHook = (input: {
  query: string;
  count: number;
  local: (words: string) => SearchAskResult[];
  index: (word: string, signal: AbortSignal) => Promise<SearchAskResult[]>;
}) => SearchPanelAskView;

const NO_ASK_VIEW: SearchPanelAskView = {
  mode: 'search',
  rowLit: false,
  announcement: '',
  keyDown: () => false,
  field: (base) => ({
    'aria-label': base.label,
    placeholder: base.placeholder,
    'aria-controls': base.controls,
    'aria-expanded': base.expanded,
    'aria-activedescendant': base.activeDescendant,
  }),
  lead: (icon) => (
    <span aria-hidden className="text-slate-400">
      {icon}
    </span>
  ),
  row: null,
  toggle: null,
  body: null,
};
const useNoAsk: SearchPanelAskHook = () => NO_ASK_VIEW;

export type SearchPanelProps = {
  client: IndexClient;
  /** Only this app's items; every app's when null. */
  app?: App | null;
  itemHref: ItemHref;
  /** The person's teams, found by name. */
  teams?: readonly TeamRef[];
  entries?: readonly SearchEntry[];
  /** Lists matching liveworkspace Blog articles, after everything else it finds (site.md "Searching the Blog"). */
  searchBlog?: boolean;
  /** The host's steps for the trimmed words (never called with none), listed under More. */
  moreFor?: (q: string) => readonly SearchMore[];
  /** Where the Explorer lives, for a folder's or team's address. */
  basePath?: string;
  /** An item's app logo; the item glyph without it. */
  renderAppLogo?: RenderAppLogo;
  /** Go to a result's address (an item in its app, a folder or team in the Explorer, a settings page). */
  onOpen: (href: string) => void;
  onClose: () => void;
  /** Ask from Search (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"); without it the panel only searches. */
  useAsk?: SearchPanelAskHook;
};

type Result = {
  key: string;
  label: string;
  hint?: string;
  icon: ReactNode;
  href: string;
  newTab?: boolean;
};
type Group = { key: string; label: string; results: Result[] };

/** The person's folders, read once as the panel opens: the first page, as many as the index gives one. */
function useFolders(client: IndexClient): readonly Folder[] {
  const [folders, setFolders] = useState<readonly Folder[]>([]);
  useEffect(() => {
    const abort = new AbortController();
    client.listFolders({ limit: 200 }, { signal: abort.signal }).then(
      (res) => setFolders(res.folders),
      () => {},
    );
    return () => abort.abort();
  }, [client]);
  return folders;
}

export function SearchPanel({
  client,
  app = null,
  itemHref,
  teams = [],
  entries = [],
  searchBlog = false,
  moreFor,
  basePath = DEFAULT_BASE_PATH,
  renderAppLogo,
  onOpen,
  onClose,
  useAsk = useNoAsk,
}: SearchPanelProps) {
  // What was typed into the search box (or the tap's stand-in) while the panel loaded carries over (handoff.ts).
  const [query, setQuery] = useState(takeSearchSeed);
  const field = useRef<HTMLInputElement>(null);
  // The field takes the focus as the panel mounts, on every device, the caret after any words carried over. A layout
  // effect: it runs before the dialog's focus trap, which keeps a focus already inside it (on a touch screen it would
  // otherwise focus the frame, and iOS would drop its keyboard). Then the hold the tap took is let go.
  useLayoutEffect(() => {
    const el = field.current;
    if (el) {
      el.focus({ preventScroll: true });
      el.setSelectionRange(el.value.length, el.value.length);
    }
    releaseSearchHold();
  }, []);
  const q = query.trim();
  const words = useMemo(() => queryWords(q), [q]);
  const found = useItemSearch(client, app, q);
  const { results: blog, pending: blogPending } = useBlogSearch(searchBlog, q);
  const folders = useFolders(client);
  const id = useId();
  const listId = `${id}-results`;
  const optionId = (index: number) => `${id}-${index}`;

  const teamName = useMemo(() => new Map(teams.map((t) => [t.id, t.name])), [teams]);
  const { own } = useSpacesHere();
  const itemResult = useCallback(
    (item: Item): Result => ({
      key: `item:${item.id}`,
      label: item.title || 'Untitled',
      icon: !isApp(item.app) ? (
        <ItemMark item={item} />
      ) : renderAppLogo ? (
        renderAppLogo(item.app)
      ) : (
        <ItemIcon />
      ),
      // An archived one has no address: its result opens the Archived view on it, which says so.
      ...(item.archivedAt
        ? {
            hint: 'Archived',
            href: archivedAskHref(explorerPath({ kind: 'archived' }, basePath), 'open', item.id),
          }
        : { href: hrefOf(item, itemHref) }),
    }),
    [renderAppLogo, basePath, itemHref],
  );
  // Everything but the index's items, for some words: what the panel finds without asking the index.
  const localGroups = useCallback(
    (words: readonly string[]): Group[] => [
      {
        key: 'folders',
        label: 'Folders',
        results: matchAll(folders, words, (f) => f.name).map((f) => {
          const team = f.teamId ? teamName.get(f.teamId) : undefined;
          return {
            key: `folder:${f.id}`,
            label: f.name,
            ...(team ? { hint: `in ${team}` } : {}),
            icon: <FolderOutlineIcon />,
            href: explorerPath(
              f.teamId
                ? { kind: 'team', id: f.teamId, folderId: f.id }
                : { kind: 'folder', id: f.id },
              basePath,
            ),
          };
        }),
      },
      {
        key: 'teams',
        label: 'Teams',
        // The reader's own space too, once it has a name of its own.
        results: matchAll(own?.converted ? [own, ...teams] : teams, words, (t) => t.name).map(
          (t) => ({
            key: `team:${t.id}`,
            label: t.name,
            icon: <TeamIcon />,
            href: explorerPath(ownSpaceView(teamFilesView(t.id), own?.id ?? null), basePath),
          }),
        ),
      },
      ...(['help', 'settings'] as const).map((group) => ({
        key: group,
        label: group === 'help' ? 'Help' : 'Settings',
        results: matchAll(
          entries.filter((e) => e.group === group),
          words,
          (e) => `${e.label} ${e.hint ?? ''}`,
        ).map((e) => ({
          key: `${group}:${e.id}`,
          label: e.label,
          ...(e.hint ? { hint: e.hint } : {}),
          icon: group === 'help' ? <HelpMarkIcon /> : <SettingsGlyphIcon />,
          href: e.href,
          ...(e.newTab ? { newTab: true } : {}),
        })),
      })),
    ],
    [folders, teams, own, teamName, entries, basePath],
  );
  const groups = useMemo<Group[]>(() => {
    if (words.length === 0) return [];
    const items = found && found.q === q ? found.items : [];
    const out: Group[] = [
      { key: 'items', label: 'Items', results: items.map(itemResult) },
      ...localGroups(words),
      // After the person's own work, Help and Settings: never above them for the same words.
      {
        key: 'blog',
        label: 'Blog',
        results: blog.map((b) => ({
          key: b.id,
          label: b.title,
          ...(b.id === 'blog:all' ? {} : { hint: 'Blog' }),
          icon: <BlogIcon />,
          href: b.href,
          newTab: true,
        })),
      },
      {
        key: 'more',
        label: 'More',
        results: (moreFor?.(q) ?? []).map((m) => ({
          key: `more:${m.id}`,
          label: m.label,
          icon: <SearchIcon />,
          href: m.href,
        })),
      },
    ];
    return out.filter((g) => g.results.length > 0);
  }, [words, found, q, itemResult, localGroups, blog, moreFor]);

  const flat = useMemo(() => groups.flatMap((g) => g.results), [groups]);
  const [active, setActive] = useState(0);
  // A new query highlights its first result again.
  const [activeFor, setActiveFor] = useState(q);
  if (activeFor !== q) {
    setActiveFor(q);
    setActive(0);
  }
  // Never below the first: an arrow pressed before any results arrive must not leave the highlight at -1.
  const shown = Math.max(0, Math.min(active, flat.length - 1));
  const searching = q !== '' && (!found || found.q !== q || (blogPending && flat.length === 0));
  const failed = found?.q === q && found.failed;

  const pick = (result: Result) => {
    onClose();
    if (result.newTab) window.open(result.href, '_blank', 'noopener,noreferrer');
    else onOpen(result.href);
  };

  // Ask from Search (liveworkspace/docs/specs/020-ask/ask.md "Ask from Search"): what the AI may look through is what
  // this panel's search could show for each of the question's words.
  const askResult = (result: Result, kind: string): SearchAskResult => ({
    key: result.key,
    label: result.label,
    kind,
    ...(result.hint ? { hint: result.hint } : {}),
    open: () => pick(result),
  });
  const GROUP_KIND: Record<string, string> = {
    folders: 'Folder',
    teams: 'Team',
    help: 'Help Article',
    settings: 'Setting',
  };
  const ask = useAsk({
    query,
    count: flat.length,
    local: (some) =>
      localGroups(queryWords(some)).flatMap((g) =>
        g.results.map((r) => askResult(r, GROUP_KIND[g.key]!)),
      ),
    index: async (word, signal) => {
      const page = await client.listItems(
        { view: 'search', q: word, limit: SEARCH_GROUP_MAX, ...(app ? { app } : {}) },
        { signal },
      );
      return page.items.map((item) =>
        askResult(itemResult(item), isAppName(item.app) ? APP_ITEMS[item.app].noun : 'Item'),
      );
    },
  });

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // Enter and the arrows confirm or move through an input method's word first (design-principles.md); a key Ask AI
    // took (in the capture phase, below) is done with.
    if (isComposingKey(e) || e.defaultPrevented) return;
    if (e.key === 'ArrowDown') setActive(Math.max(0, Math.min(flat.length - 1, shown + 1)));
    else if (e.key === 'ArrowUp') setActive(Math.max(0, shown - 1));
    else if (e.key === 'Enter' && flat[shown]) pick(flat[shown]);
    else return;
    e.preventDefault();
  };

  const scrollTo = useRef<HTMLDivElement>(null);
  useEffect(() => {
    scrollTo.current
      ?.querySelector(`[aria-selected="true"]`)
      ?.scrollIntoView?.({ block: 'nearest' });
  }, [shown]);

  let index = -1;
  return (
    <Dialog
      onClose={onClose}
      ariaLabel="Search"
      size="lg"
      // A screen of its own on a phone, not a drawer (a top-level dialog).
      phoneSheet={false}
      className="overflow-hidden max-h-[calc(100dvh-2rem)] sm:mt-[12vh] sm:max-h-[76vh] sm:self-start"
    >
      <div className="flex items-center gap-2 border-b border-slate-100 px-3 py-2 dark:border-slate-800">
        {ask.lead(<SearchIcon />)}
        <input
          ref={field}
          type="text"
          role="combobox"
          aria-autocomplete="list"
          {...ask.field({
            label: 'Search',
            placeholder: 'Search items, folders, teams, help…',
            controls: listId,
            expanded: flat.length > 0,
            activeDescendant: flat.length > 0 ? optionId(shown) : undefined,
          })}
          autoComplete="off"
          spellCheck={false}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          // Ask AI's keys first, Tab among them, before the dialog's focus trap hears it.
          onKeyDownCapture={(e) => {
            if (!isComposingKey(e)) ask.keyDown(e, shown === 0);
          }}
          className="h-9 min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500 dark:text-slate-100 dark:placeholder:text-slate-400"
        />
        {ask.toggle}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="relative touch-target -mr-1 flex h-7 min-w-7 shrink-0 items-center justify-center rounded px-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          {/* The key that closes it, on a keyboard's screen; a touch screen has no Esc. */}
          <kbd className="text-[10px] font-medium pointer-coarse:hidden">Esc</kbd>
          <span className="hidden pointer-coarse:block">
            <CloseIcon size={14} />
          </span>
        </button>
      </div>
      <p aria-live="polite" className="sr-only">
        {ask.mode === 'search' && q && !searching
          ? `${flat.length} ${flat.length === 1 ? 'result' : 'results'}`
          : ''}
      </p>
      <p aria-live="polite" className="sr-only">
        {ask.announcement}
      </p>
      {ask.mode === 'ask' ? (
        <div className="min-h-0 flex-1 overflow-y-auto py-1">{ask.body}</div>
      ) : null}
      <div
        ref={scrollTo}
        hidden={ask.mode === 'ask'}
        id={listId}
        // A listbox only while it holds options: its hint ("Start typing", "Nothing matches") is plain text, which a
        // listbox may not hold and a screen reader would skip.
        role={groups.length > 0 || ask.row ? 'listbox' : undefined}
        aria-label={groups.length > 0 || ask.row ? 'Results' : undefined}
        className="min-h-0 flex-1 overflow-y-auto py-1"
      >
        {ask.row}
        {groups.map((group) => (
          <div key={group.key} role="group" aria-label={group.label}>
            <p
              aria-hidden
              className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400"
            >
              {group.label}
            </p>
            {group.results.map((result) => {
              index += 1;
              const at = index;
              const on = at === shown && !ask.rowLit;
              return (
                <div
                  key={result.key}
                  id={optionId(at)}
                  role="option"
                  aria-selected={on}
                  data-search-result={result.key}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(result)}
                  onMouseEnter={() => setActive(at)}
                  className={`flex min-h-8 cursor-pointer items-center gap-2 px-3 py-1.5 text-sm ${
                    on
                      ? 'bg-brand-100 text-brand-900 dark:bg-brand-500/15 dark:text-brand-100'
                      : 'text-slate-700 dark:text-slate-200'
                  }`}
                >
                  <span
                    aria-hidden
                    className="flex size-4 shrink-0 items-center justify-center text-slate-500 dark:text-slate-400 [&>svg]:max-h-4 [&>svg]:max-w-4"
                  >
                    {result.icon}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{result.label}</span>
                  {result.hint ? (
                    <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                      {result.hint}
                    </span>
                  ) : null}
                </div>
              );
            })}
          </div>
        ))}
        {groups.length === 0 ? (
          <p className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            {q === ''
              ? 'Start typing to search.'
              : searching
                ? 'Searching…'
                : failed
                  ? 'Search couldn’t reach your items just now. Try again in a moment.'
                  : `Nothing matches ${quoted(q)}.`}
          </p>
        ) : null}
      </div>
    </Dialog>
  );
}
