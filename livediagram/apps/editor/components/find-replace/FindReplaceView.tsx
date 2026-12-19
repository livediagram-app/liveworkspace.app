'use client';

// Find & Replace's body inside Tools (docs/specs/007-editor/find-and-replace.md "The list", "Replace", "States",
// "Keyboard and screen reader"; blueprint "Presentation and UX", "Accessibility"): the Find and Replace fields, Match
// case, Whole word and This tab / All tabs, the summary with Previous and Next, the matches grouped by tab, and
// Replace and Replace All (none of the replacing when find-only). Props only: FindReplacePanel binds it to the editor, so every state is tested here alone.
import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode } from 'react';
import {
  lucideChevronDown,
  lucideChevronUp,
  lucideLock,
  lucideReplace,
  lucideSearch,
  lucideX,
} from '@liveworkspace/icons/lucide';
import {
  Button,
  isComposingKey,
  lucideGlyph,
  Spinner,
  TextInput,
  Tooltip,
} from '@liveworkspace/ui';
import { SegmentedRadio } from '@liveworkspace/workbench/components/primitives/SegmentedRadio';
import { FIND_QUERY_MAX } from '@liveworkspace/workbench/lib/find/find-text';
import type { FindReplaceMatch, TabGroup } from './find-replace-search';
import { emptyLine, rowContext, rowName, type FindScope } from './find-replace-words';

const SearchIcon = /* @__PURE__ */ lucideGlyph(lucideSearch, 16);
const ReplaceIcon = /* @__PURE__ */ lucideGlyph(lucideReplace, 16);
const UpIcon = /* @__PURE__ */ lucideGlyph(lucideChevronUp, 16);
const DownIcon = /* @__PURE__ */ lucideGlyph(lucideChevronDown, 16);
const LockIcon = /* @__PURE__ */ lucideGlyph(lucideLock, 12);
const ClearIcon = /* @__PURE__ */ lucideGlyph(lucideX, 14);

/** What the view renders: how a frame finds Tools' panel holding it, to keep a match clear of it. */
export const FIND_REPLACE_VIEW_SELECTOR = '[data-find-replace]';

/** Rows drawn at most (blueprint D72); Previous, Next and Replace All still reach every match. */
export const FIND_REPLACE_ROWS_MAX = 300;

const SCOPES = [
  { id: 'tab', label: 'This tab' },
  { id: 'all', label: 'All tabs' },
] as const satisfies readonly { id: FindScope; label: string }[];

export type FindReplaceViewProps = {
  query: string;
  replacement: string;
  matchCase: boolean;
  wholeWord: boolean;
  scope: FindScope;
  // A one-tab link: no This tab / All tabs choice.
  tabScoped: boolean;
  // Someone who cannot edit: no Replace field, no Replace or Replace All, no Alt+Enter.
  findOnly: boolean;
  onQuery: (q: string) => void;
  onReplacement: (r: string) => void;
  onMatchCase: (on: boolean) => void;
  onWholeWord: (on: boolean) => void;
  onScope: (s: FindScope) => void;
  // All tabs is loading the tabs not opened yet.
  loading: boolean;
  // Any text to search in the scope at all.
  hasText: boolean;
  matches: readonly FindReplaceMatch[];
  groups: readonly TabGroup[];
  summary: string;
  current: number | null;
  // The line after a replace ("Replaced 14 in 6 tabs") or why one was refused; null otherwise.
  report: string | null;
  onGoTo: (index: number) => void;
  onNext: () => void;
  onPrevious: () => void;
  onReplace: () => void;
  onReplaceAll: () => void;
  // Bumped to put the caret back in the Find field (the shortcut, again).
  focusAsk: number;
};

/** A labelled field with its glyph at the start and, while it holds text, a clear button at the end. */
function Field({
  id,
  label,
  icon,
  value,
  placeholder,
  onChange,
  onKeyDown,
  inputRef,
  initialFocus,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
  onKeyDown: (e: KeyboardEvent<HTMLInputElement>) => void;
  inputRef?: React.Ref<HTMLInputElement>;
  // Tools opened out of sight puts the caret here as it shows (useToolReveal).
  initialFocus?: boolean;
}) {
  return (
    <div className="relative">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 left-2.5 flex items-center text-slate-400 dark:text-slate-400"
      >
        {icon}
      </span>
      <TextInput
        ref={inputRef}
        id={id}
        compact
        {...(initialFocus ? { 'data-tool-initial-focus': '' } : {})}
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        autoComplete="off"
        maxLength={FIND_QUERY_MAX}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={onKeyDown}
        className="h-9 !pl-8 !pr-9 pointer-coarse:h-11"
      />
      {value !== '' ? (
        <button
          type="button"
          aria-label={`Clear ${label}`}
          onClick={() => onChange('')}
          className="absolute inset-y-0 right-1 my-auto flex size-7 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-2 focus-visible:outline-brand-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <ClearIcon size={14} />
        </button>
      ) : null}
    </div>
  );
}

/** Match case and Whole word: a pressed chip each, named in full. */
function OptionChip({
  label,
  on,
  onPress,
  children,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-pressed={on}
        aria-label={label}
        onClick={onPress}
        className={`flex h-7 min-w-9 cursor-pointer items-center justify-center rounded-md border px-2 text-[13px] font-semibold leading-none transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-brand-600 pointer-coarse:h-10 pointer-coarse:min-w-11 motion-reduce:transition-none ${
          on
            ? 'border-brand-700 bg-brand-700 text-white dark:border-brand-600 dark:bg-brand-600'
            : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-slate-600 dark:hover:text-white'
        }`}
      >
        {children}
      </button>
    </Tooltip>
  );
}

// Drawn only while there are matches to step through.
function StepButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: ReactNode;
}) {
  // A universal chevron: named for a screen reader, no tooltip (tooltips-hover-cards-popovers.md).
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onPress}
      className="flex size-7 cursor-pointer items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-600 pointer-coarse:size-10 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
    >
      {children}
    </button>
  );
}

/** One match: what it is in, and the words around it with the match marked. */
function MatchRow({
  match,
  index,
  tabName,
  current,
  onGoTo,
}: {
  match: FindReplaceMatch;
  index: number;
  tabName: string;
  current: boolean;
  onGoTo: (index: number) => void;
}) {
  const c = rowContext(match);
  const held = match.target.held;
  return (
    <li>
      <button
        type="button"
        data-find-row={index}
        aria-current={current ? 'true' : undefined}
        aria-label={rowName(match, tabName)}
        onClick={() => onGoTo(index)}
        className={`group/row relative flex w-full cursor-pointer flex-col gap-0.5 rounded-lg py-1.5 pl-3 pr-2 text-left transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-600 pointer-coarse:py-2.5 motion-reduce:transition-none ${
          current
            ? 'bg-brand-50 dark:bg-brand-500/10'
            : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
        }`}
      >
        {current ? (
          <span
            aria-hidden
            className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-brand-600 dark:bg-brand-400"
          />
        ) : null}
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          <span className="truncate">{match.target.kind}</span>
          {held ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded bg-slate-100 px-1 py-px text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              <LockIcon size={10} />
              {held === 'locked' ? 'Locked' : 'From a Sheet'}
            </span>
          ) : null}
        </span>
        <span className="line-clamp-2 break-words text-[13px] leading-snug text-slate-700 dark:text-slate-200">
          {c.cutStart ? '…' : ''}
          {c.before}
          <mark className="rounded-[3px] bg-brand-100 px-px font-semibold text-slate-900 dark:bg-brand-500/30 dark:text-slate-50">
            {c.match}
          </mark>
          {c.after}
          {c.cutEnd ? '…' : ''}
        </span>
      </button>
    </li>
  );
}

// Up and Down walk the rows, Home and End to the ends: the list is one stop in the tab order, its rows a column.
function walkRows(e: KeyboardEvent<HTMLElement>) {
  const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
  if (!keys.includes(e.key)) return;
  const rows = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[data-find-row]')];
  const at = rows.indexOf(document.activeElement as HTMLButtonElement);
  const next =
    e.key === 'Home'
      ? 0
      : e.key === 'End'
        ? rows.length - 1
        : Math.max(0, Math.min(rows.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)));
  e.preventDefault();
  rows[next]?.focus();
}

export function FindReplaceView(props: FindReplaceViewProps) {
  const {
    query,
    replacement,
    matchCase,
    wholeWord,
    scope,
    tabScoped,
    findOnly,
    loading,
    hasText,
    matches,
    groups,
    summary,
    current,
    report,
  } = props;
  const findId = useId();
  const replaceId = useId();
  const field = useRef<HTMLInputElement | null>(null);
  // The caret into Find, its text selected, on opening and whenever the shortcut asks again.
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, [props.focusAsk]);

  const count = matches.length;
  const replaceable = matches.some((m) => m.target.held === null);
  const empty = count === 0 ? emptyLine({ query, scope, hasText, matchCase, wholeWord }) : null;

  // Enter steps (Shift: back), Alt+Enter replaces every match; in Replace, Enter replaces the one in hand.
  const fieldKeys = (inReplace: boolean) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || isComposingKey(e)) return;
    e.preventDefault();
    if (e.altKey) {
      if (!findOnly) props.onReplaceAll();
    } else if (inReplace) props.onReplace();
    else if (e.shiftKey) props.onPrevious();
    else props.onNext();
  };

  return (
    <div data-find-replace="" className="flex min-h-0 flex-col gap-3 px-4 pb-4 pt-1">
      <div className="flex flex-col gap-2">
        <Field
          id={findId}
          label="Find"
          icon={<SearchIcon size={16} />}
          value={query}
          placeholder="Find"
          onChange={props.onQuery}
          onKeyDown={fieldKeys(false)}
          inputRef={field}
          initialFocus
        />
        {findOnly ? null : (
          <Field
            id={replaceId}
            label="Replace with"
            icon={<ReplaceIcon size={16} />}
            value={replacement}
            placeholder="Replace with"
            onChange={props.onReplacement}
            onKeyDown={fieldKeys(true)}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <OptionChip label="Match case" on={matchCase} onPress={() => props.onMatchCase(!matchCase)}>
          <span aria-hidden>Aa</span>
        </OptionChip>
        <OptionChip label="Whole word" on={wholeWord} onPress={() => props.onWholeWord(!wholeWord)}>
          <span aria-hidden className="rounded-[2px] border-b-2 border-current px-0.5">
            ab
          </span>
        </OptionChip>
        {tabScoped ? null : (
          <SegmentedRadio
            label="Where to look"
            options={SCOPES}
            value={scope}
            onChange={props.onScope}
            className="ml-auto w-44 pointer-coarse:w-52"
          />
        )}
      </div>

      <div className="flex min-h-7 items-center gap-2 border-t border-slate-100 pt-2 dark:border-slate-800">
        <p
          role="status"
          aria-live="polite"
          className="min-w-0 flex-1 text-xs text-slate-600 dark:text-slate-300"
        >
          {loading ? (
            <span className="inline-flex items-center gap-1.5">
              <Spinner size={12} />
              Loading tabs…
            </span>
          ) : report ? (
            <span className="font-medium text-slate-900 dark:text-slate-50">{report}</span>
          ) : count > 0 ? (
            summary
          ) : null}
        </p>
        {count > 0 ? (
          <span className="flex shrink-0 items-center gap-0.5">
            <span className="mr-1 text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {current === null
                ? ''
                : `${(current + 1).toLocaleString('en-GB')} of ${count.toLocaleString('en-GB')}`}
            </span>
            <StepButton label="Previous match" onPress={props.onPrevious}>
              <UpIcon size={16} />
            </StepButton>
            <StepButton label="Next match" onPress={props.onNext}>
              <DownIcon size={16} />
            </StepButton>
          </span>
        ) : null}
      </div>

      {empty && !loading ? (
        <div className="rounded-xl bg-slate-50 px-4 py-5 text-center dark:bg-slate-800/50">
          <p className="text-[13px] text-slate-700 dark:text-slate-200">{empty.line}</p>
          {empty.hint ? (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{empty.hint}</p>
          ) : null}
        </div>
      ) : null}

      {count > 0 ? (
        <div
          data-find-list=""
          onKeyDown={walkRows}
          className="-mx-2 max-h-[min(22rem,45vh)] min-h-0 overflow-y-auto overscroll-contain px-2"
        >
          {groups.map((g) => {
            if (g.first >= FIND_REPLACE_ROWS_MAX) return null;
            const rows = matches.slice(g.first, Math.min(g.first + g.count, FIND_REPLACE_ROWS_MAX));
            return (
              <section
                key={g.tabId}
                role="group"
                aria-label={`${g.name}, ${g.count.toLocaleString('en-GB')} ${g.count === 1 ? 'match' : 'matches'}`}
                className="pb-2"
              >
                <h3
                  aria-hidden
                  className="sticky top-0 z-10 flex items-baseline gap-1.5 bg-white/95 px-1 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500 backdrop-blur-sm dark:bg-slate-900/95 dark:text-slate-400"
                >
                  <span className="truncate normal-case tracking-normal text-slate-800 dark:text-slate-100">
                    {g.name}
                  </span>
                  <span aria-hidden>·</span>
                  <span className="tabular-nums">{g.count.toLocaleString('en-GB')}</span>
                </h3>
                <ul className="flex flex-col">
                  {rows.map((m, i) => (
                    <MatchRow
                      key={`${g.first + i}`}
                      match={m}
                      index={g.first + i}
                      tabName={g.name}
                      current={current === g.first + i}
                      onGoTo={props.onGoTo}
                    />
                  ))}
                </ul>
              </section>
            );
          })}
          {count > FIND_REPLACE_ROWS_MAX ? (
            <p className="px-1 pb-1 text-xs text-slate-500 dark:text-slate-400">
              Showing the first {FIND_REPLACE_ROWS_MAX}.
              {findOnly ? '' : ' Replace All changes every match.'}
            </p>
          ) : null}
        </div>
      ) : null}

      {findOnly ? null : (
        <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
          <Button
            variant="secondary"
            size="sm"
            disabled={count === 0}
            onClick={props.onReplace}
            className="pointer-coarse:h-11"
          >
            Replace
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={!replaceable}
            onClick={props.onReplaceAll}
            className="pointer-coarse:h-11"
          >
            Replace All
          </Button>
        </div>
      )}
    </div>
  );
}
