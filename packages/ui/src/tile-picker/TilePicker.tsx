'use client';

// The gallery pickers' one dialog: the rule builder's Add an Action and Pick a Trigger (docs/specs/026-plan/
// automations.md "The rule builder"), the form builder's Add a Question (docs/specs/030-forms/forms.md "The form
// card, top to bottom") and the Explorer's Add Widget (liveworkspace/docs/specs/004-index/one-explorer.md "Widgets you
// add"). The dialog hero header with the picker's art, a search that narrows the tiles across the groups, a rail that
// scrolls to a group from sm (the shared CategoryRail; chips on a phone), and the grouped tiles: each a picture that plays on hover (TileStage),
// the tile's icon, its name, a line on what it does and, where it has one, its state (Added, at its limit, how many
// are in, or the choice it asks for next). The arrow keys walk the tiles; Enter picks.
//
// Here in @liveworkspace/ui so the Explorer (which can't reach the workbench) draws the same gallery as the editors'
// pickers. An editor passes its modal-guarded dialog (`dialog`; @liveworkspace/automations-ui/tile-picker/TilePicker
// binds it), so the editor's shortcuts go quiet behind it.

import {
  useId,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Button } from '../Button';
import { Chip } from '../optical/Chip';
import { useMediaQuery } from '../useMediaQuery';
import { isComposingKey } from '../composing-key';
import { Dialog as DialogShell, type DialogProps } from '../dialog/Dialog';
import { HeroDialogHeader, type HeroArt } from '../dialog/hero';
import { SearchInput } from '../SearchInput';
import { CategoryRail } from '../CategoryRail';
import { prefersReducedMotion } from '../motion-preference';

/** What a tile says of itself under its line: `added` (one of it is in, a tick, green), `limit` (as many as may be
 *  are in, amber), `count` (some are in and more may be, quiet) or `next` (picking it asks a choice first, a
 *  chevron). */
export type PickerTileState = { tone: 'added' | 'limit' | 'count' | 'next'; label: string };

export type PickerTile<K extends string> = {
  key: K;
  name: string;
  line: string;
  icon: ReactNode;
  scene: ReactNode;
  // A mark after the name (the Pro badge on an action the owner's tier does not include).
  badge?: ReactNode;
  // The tile's states, in a row under its words (Add Widget's Added, "4 of 4 added", "1 of 4 on Home", "Pick a
  // Folder").
  states?: readonly PickerTileState[];
  // Can't be picked now (a widget already added): dimmed, and the arrow keys walk past it.
  disabled?: boolean;
};

export type PickerSection<K extends string> = {
  id: string;
  name: string;
  // A note beside the group's name (AI's daily allowance).
  note?: string;
  // The note tells of a limit reached (no AI credits left this month): amber, as every meter at its limit.
  noteAtLimit?: boolean;
  // Why the group's tiles are dimmed: the rule holds all it may of them.
  full?: string;
  // A pill after the group's name ("New").
  badge?: string;
  // A line under the group's tiles.
  footnote?: string;
  tiles: readonly PickerTile<K>[];
};

const CHIP_ON =
  'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900';
const CHIP_OFF =
  'border-slate-200 bg-white text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-slate-600';
const TILE =
  'flex w-full cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-200 bg-white text-left outline-none transition duration-micro hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-[0_12px_28px_-12px_rgba(76,29,149,0.28),0_2px_6px_rgba(15,23,42,0.06)] focus-visible:border-brand-400 focus-visible:ring-2 focus-visible:ring-brand-400/50 active:translate-y-0 disabled:cursor-not-allowed disabled:hover:translate-y-0 disabled:hover:border-slate-200 disabled:hover:shadow-none motion-reduce:transition-none dark:border-slate-700 dark:bg-slate-900 dark:hover:border-brand-500/60 dark:disabled:hover:border-slate-700';

const STATE: Record<PickerTileState['tone'], string> = {
  added: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
  limit: 'bg-amber-50 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200',
  count: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  next: 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200',
};

/** A tile's state chip: a tick before Added, a chevron after a choice still to make. */
function TileState({ state }: { state: PickerTileState }) {
  return (
    <span
      data-picker-state={state.tone}
      className={`inline-flex min-h-5 max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-semibold ${STATE[state.tone]}`}
    >
      {state.tone === 'added' ? (
        <svg
          viewBox="0 0 12 12"
          className="size-3"
          aria-hidden
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path d="m2.5 6.2 2.3 2.3 4.7-5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
      <span className="text-optical-centre">{state.label}</span>
      {state.tone === 'next' ? (
        <svg
          viewBox="0 0 12 12"
          className="size-3"
          aria-hidden
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
        >
          <path d="m4.5 2.5 3.5 3.5-3.5 3.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ) : null}
    </span>
  );
}

const fold = (s: string) => s.toLocaleLowerCase();

/** The sections narrowed to the tiles whose name or line holds the query; sections left empty drop out. */
function searchSections<K extends string>(
  sections: readonly PickerSection<K>[],
  query: string,
): PickerSection<K>[] {
  const q = fold(query.trim());
  if (!q) return [...sections];
  return sections
    .map((s) => ({
      ...s,
      tiles: s.tiles.filter((t) => fold(t.name).includes(q) || fold(t.line).includes(q)),
    }))
    .filter((s) => s.tiles.length > 0);
}

// Where a group's heading sits in the scrolling list, as the scrollTop that brings it to the list's top (below the
// list's own top padding). Measured on screen: the list is \`relative\`, so a heading's offsetTop already counts from
// it, and taking the list's own offsetTop off as well landed a rail jump a header's height short of the group.
function headingTop(el: HTMLElement, box: HTMLElement): number {
  const pad = parseFloat(getComputedStyle(box).paddingTop) || 0;
  return el.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - pad;
}

export function TilePicker<K extends string>({
  title,
  line,
  art,
  noun,
  emptyHint,
  sections,
  current,
  onPick,
  onClose,
  help,
  dialog: Dialog = DialogShell,
}: {
  title: string;
  // The header's line under the title (for screen readers alone on a phone).
  line: string;
  // The header's art and title mark (AddActionHeroArt, AutomationsHeroArt, AddQuestionHeroArt).
  art: HeroArt;
  // What a tile is, for the search and the rail: "action", "trigger", "question type".
  noun: string;
  // The empty search's suggestion: "Try another word, such as “label”".
  emptyHint: string;
  sections: readonly PickerSection<K>[];
  // The step's kind now, badged Current.
  current?: K | undefined;
  onPick: (key: K) => void;
  onClose: () => void;
  // Its Help, the app's help link in its `header` look (or a HeaderHelpLink), in the pill with the close.
  help?: ReactNode;
  // The dialog it opens in: an editor's modal-guarded one, else the shared shell.
  dialog?: ComponentType<DialogProps>;
}) {
  const titleId = useId();
  const phone = useMediaQuery('(max-width: 639.98px)');
  const [query, setQuery] = useState('');
  const [active, setActive] = useState<string>('all');
  const shown = useMemo(() => searchSections(sections, query), [sections, query]);
  const scroller = useRef<HTMLDivElement>(null);
  const refs = useRef(new Map<string, HTMLElement>());
  const groupsLabel = `${noun.charAt(0).toUpperCase()}${noun.slice(1)} groups`;

  // The tiles in reading order, for the arrow keys.
  const tiles = () =>
    Array.from(scroller.current?.querySelectorAll<HTMLButtonElement>('[data-picker-tile]') ?? []);
  const columns = () => {
    const grid = scroller.current?.querySelector<HTMLElement>('[data-picker-grid]');
    if (!grid) return 1;
    return Math.max(
      1,
      getComputedStyle(grid).gridTemplateColumns.split(' ').filter(Boolean).length,
    );
  };
  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const list = tiles();
    const at = list.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const step =
      e.key === 'ArrowRight'
        ? 1
        : e.key === 'ArrowLeft'
          ? -1
          : e.key === 'ArrowDown'
            ? columns()
            : e.key === 'ArrowUp'
              ? -columns()
              : 0;
    if (!step) return;
    e.preventDefault();
    // A full group's tiles are disabled and take no focus: the keys walk past them.
    let next = at + step;
    while (next >= 0 && next < list.length && list[next]!.disabled) next += step;
    if (next < 0) {
      scroller.current
        ?.closest('[data-dialog-panel]')
        ?.querySelector<HTMLInputElement>('input')
        ?.focus();
      return;
    }
    if (next >= list.length) {
      next = list.length - 1;
      while (next > at && list[next]!.disabled) next -= 1;
    }
    list[next]?.focus();
  };
  const onSearchKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (isComposingKey(e)) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      // A tile that can't be picked takes no focus: the first that can.
      tiles()
        .find((t) => !t.disabled)
        ?.focus();
    } else if (e.key === 'Enter') {
      const first = shown.flatMap((s) => (s.full ? [] : s.tiles)).find((t) => !t.disabled);
      if (first) {
        e.preventDefault();
        onPick(first.key);
      }
    }
  };

  const jump = (id: string) => {
    setActive(id);
    const box = scroller.current;
    if (!box) return;
    const smooth = !prefersReducedMotion();
    const el = refs.current.get(id);
    const top = id === 'all' || !el ? 0 : headingTop(el, box);
    box.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
  };
  // The rail follows the scroll: the last group whose heading has reached the top.
  const onScroll = () => {
    const box = scroller.current;
    if (!box || query) return;
    if (box.scrollTop < 4) return setActive('all');
    let at = 'all';
    for (const s of shown) {
      const el = refs.current.get(s.id);
      if (el && headingTop(el, box) <= box.scrollTop + 24) at = s.id;
    }
    setActive(at);
  };

  const nav = [{ id: 'all', name: 'All' }, ...sections.map((s) => ({ id: s.id, name: s.name }))];

  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      size="3xl"
      phoneSheet
      initialFocus="first"
      className="max-h-[min(44rem,calc(100dvh-2rem))] overflow-hidden"
    >
      {/* The dialog hero header (dialog-hero-header.md), under the sheet's handle on a phone. Only Help and the close
          stand beside the title, so the centre piece moves out to 9rem from the edge (6rem with the close alone),
          28px clear of them. */}
      <HeroDialogHeader
        art={art}
        titleId={titleId}
        title={title}
        subtitle={line}
        help={help}
        onClose={onClose}
        underHandle
        className={help ? '[--hero-centre-end:9rem]' : '[--hero-centre-end:6rem]'}
      />
      <div className="flex flex-col gap-3 border-b border-slate-100 px-6 py-3 dark:border-slate-800">
        <SearchInput
          value={query}
          onChange={(v) => {
            setQuery(v);
            setActive('all');
            scroller.current?.scrollTo({ top: 0 });
          }}
          placeholder={`Find ${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`}
          ariaLabel={`Find ${/^[aeiou]/i.test(noun) ? 'an' : 'a'} ${noun}`}
          clearAriaLabel="Clear Search"
          clearDescription={`Show every ${noun} again.`}
          onKeyDown={onSearchKey}
          autoFocus
        />
        {phone && !query ? (
          <div
            role="group"
            aria-label={groupsLabel}
            // Swiped sideways: no scrollbar under the chips (it drew a grey bar across the sheet).
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {nav.map((n) => (
              <button
                key={n.id}
                type="button"
                aria-pressed={active === n.id}
                onClick={() => jump(n.id)}
                className={`inline-flex h-11 shrink-0 cursor-pointer items-center rounded-full border px-3.5 text-[13px] font-medium transition ${active === n.id ? CHIP_ON : CHIP_OFF}`}
              >
                <span className="text-optical-line">{n.name}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>
      <div className="flex min-h-0 flex-1">
        {phone ? null : (
          <CategoryRail
            categories={nav.map((n) => ({ id: n.id, label: n.name }))}
            value={active}
            onChoose={jump}
            ariaLabel={groupsLabel}
            disabled={Boolean(query)}
            onRight={() =>
              tiles()
                .find((t) => !t.disabled)
                ?.focus()
            }
            // As wide as its longest category's name (Add a Question's "Ratings and Numbers" was cut short at a fixed 11rem),
            // between 11rem and 13rem; a longer name wraps to a second line.
            className="w-max min-w-44 max-w-52 shrink-0 border-r border-slate-100 p-3 dark:border-slate-800"
          />
        )}
        <div
          ref={scroller}
          onScroll={onScroll}
          onKeyDown={onGridKey}
          className="relative min-h-0 flex-1 overflow-y-auto px-5 pb-6 pt-4"
        >
          {shown.length === 0 ? (
            <div className="flex flex-col items-center gap-3 py-12 text-center animate-fade-in">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                No {noun}s match
              </p>
              <p className="text-[13px] text-slate-500 dark:text-slate-400">{emptyHint}</p>
              <Button variant="secondary" size="sm" onClick={() => setQuery('')}>
                Clear Search
              </Button>
            </div>
          ) : (
            <div key={query ? 'search' : 'all'} className="flex flex-col gap-5">
              {shown.map((s) => (
                <section
                  key={s.id}
                  aria-labelledby={`${titleId}-${s.id}`}
                  ref={(el) => {
                    if (el) refs.current.set(s.id, el);
                    else refs.current.delete(s.id);
                  }}
                  className="flex flex-col gap-2"
                >
                  <div className="flex items-baseline justify-between gap-3 px-0.5">
                    <h3
                      id={`${titleId}-${s.id}`}
                      className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500 dark:text-slate-400"
                    >
                      {s.name}
                      {s.badge ? (
                        <Chip className="bg-brand-100 px-1.5 py-px text-[10px] font-semibold normal-case tracking-normal text-brand-700 dark:bg-brand-500/20 dark:text-brand-200">
                          {s.badge}
                        </Chip>
                      ) : null}
                    </h3>
                    {s.full ? (
                      <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">
                        {s.full}
                      </span>
                    ) : s.note ? (
                      <span
                        data-picker-note={s.noteAtLimit ? 'limit' : ''}
                        className={`text-[11px] ${
                          s.noteAtLimit
                            ? 'font-medium text-amber-700 dark:text-amber-300'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {s.note}
                      </span>
                    ) : null}
                  </div>
                  <ul
                    data-picker-grid=""
                    className="lvd-cascade grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                  >
                    {s.tiles.map((t) => (
                      <li key={t.key} className="flex">
                        <button
                          type="button"
                          data-picker-tile={t.key}
                          disabled={Boolean(s.full) || Boolean(t.disabled)}
                          aria-current={t.key === current ? 'true' : undefined}
                          onClick={() => onPick(t.key)}
                          // A full group dims whole; a tile already added keeps its words legible and quiets only its
                          // picture, so its state reads.
                          className={`${TILE} ${s.full ? 'disabled:opacity-50' : ''}`}
                        >
                          {t.disabled && !s.full ? (
                            <span className="flex flex-col opacity-50 saturate-50">{t.scene}</span>
                          ) : (
                            t.scene
                          )}
                          <span className="flex items-start gap-2.5 px-3 pb-3 pt-2.5">
                            {t.icon}
                            <span className="flex min-w-0 flex-col gap-0.5">
                              <span className="flex items-center gap-1.5 text-[13px] font-semibold text-slate-900 dark:text-slate-50">
                                {t.name}
                                {t.badge}
                                {t.key === current ? (
                                  <Chip className="bg-brand-100 px-1.5 py-px text-[10px] font-semibold text-brand-700 dark:bg-brand-500/20 dark:text-brand-200">
                                    Current
                                  </Chip>
                                ) : null}
                              </span>
                              <span className="text-[12px] leading-snug text-slate-500 dark:text-slate-400">
                                {t.line}
                              </span>
                            </span>
                          </span>
                          {t.states?.length ? (
                            <span className="-mt-1 flex flex-wrap gap-1 px-3 pb-3">
                              {t.states.map((st) => (
                                <TileState key={st.tone} state={st} />
                              ))}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {s.footnote ? (
                    <p className="px-0.5 text-[12px] text-slate-500 dark:text-slate-400">
                      {s.footnote}
                    </p>
                  ) : null}
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
