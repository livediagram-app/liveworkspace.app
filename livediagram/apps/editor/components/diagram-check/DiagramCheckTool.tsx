'use client';

// Diagram Check's view inside Tools (docs/specs/008-canvas/diagram-check.md "What it shows", "Fixes", "Alt text",
// "Keyboard and screen readers"): the Problems and Suggestions tiles, the chosen tab's findings grouped by kind with
// Fix All, Looks good, a description's field opened in place, and each fix said on the shared toast with Undo.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { lucideCheck, lucideClipboardCheck } from '@liveworkspace/icons/lucide';
import { CompactEmptyState, IconSlot, lucideGlyph } from '@liveworkspace/ui';
import { requestToolsView } from '@liveworkspace/workbench/components/chrome/tools-door';
import {
  groupFindings,
  type CheckFinding,
  type CheckFixAction,
  type CheckGroup,
  type DiagramCheck,
} from '@livediagram/diagram-lint';
import { contentBounds, type Element, type Tab } from '@livediagram/document';
import { cleanImageAlt } from '@liveworkspace/element-model/image-alt';
import { track } from '@/lib/telemetry';
import { AltTextForm } from './AltTextForm';
import { lockedElementIds } from '@/lib/locked-element-ids';
import { CheckFindingRow, CheckGroupRow, fixBlocked, type RowHandlers } from './CheckFindingRow';
import { recheckNow, useDiagramCheck } from './diagram-check-store';

const TickIcon = /* @__PURE__ */ lucideGlyph(lucideCheck, 22);
const CheckIcon = /* @__PURE__ */ lucideGlyph(lucideClipboardCheck, 18);

export const CHANGED_NOTICE = 'That problem has changed. Diagram Check has looked again.';

/** What the view needs of the editor, handed by the tool's host. */
export type DiagramCheckActions = {
  tab: Tab;
  /** Why the tab may not be changed now ("This tab is locked."), or null. */
  blocked: string | null;
  /** One undo step that replaces the tab's elements, synced as any edit is. */
  commitElements: (map: (els: Element[]) => Element[]) => void;
  setTabDescription: (text: string) => void;
  select: (ids: readonly string[]) => void;
  /** Brings `bounds` into the part of the canvas in sight; `finding` is the row pressed (a phone peeks at it). */
  reveal: (bounds: { x: number; y: number; w: number; h: number }, finding: CheckFinding) => void;
  /** Runs a fix line on the tab: its elements after, or null when it no longer applies. */
  applyFix: (tab: Tab, line: string) => Promise<Element[] | null>;
  /** Fix All: the lines in turn, each on the tab the one before left; null when none applies. */
  applyFixes: (
    tab: Tab,
    lines: readonly string[],
  ) => Promise<{ elements: Element[]; applied: number } | null>;
  /** Says what a fix did on the shared toast, with Undo (the editor's own undo of that step). */
  fixed: (message: string) => void;
  /** Write with AI for a picture or the tab, or null where it is not offered. */
  writeWithAi:
    ((target: { kind: 'tab' } | { kind: 'image'; imageId: string }) => Promise<string>) | null;
};

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The summary for a screen reader: "2 problems, 3 suggestions"; "No problems, 1 suggestion". */
export function summaryOf(check: DiagramCheck): string {
  const problems = check.problems.length ? plural(check.problems.length, 'problem') : 'No problems';
  return check.suggestions.length
    ? `${problems}, ${plural(check.suggestions.length, 'suggestion')}`
    : problems;
}

/** The Problems tile's line: "1 error, 3 warnings", or "all clear". */
export function problemsLine(problems: readonly CheckFinding[]): string {
  if (!problems.length) return 'all clear';
  const errors = problems.filter((f) => f.severity === 'error').length;
  const warnings = problems.length - errors;
  return [errors ? plural(errors, 'error') : '', warnings ? plural(warnings, 'warning') : '']
    .filter(Boolean)
    .join(', ');
}

// What one fix did, naming what it changed (`s`, as the lint names it).
const DID_ONE: Readonly<Record<CheckFixAction, (s: string) => string>> = {
  Reroute: (s) => `Rerouted ${s}.`,
  Move: (s) => `Moved ${s}.`,
  MoveLabel: (s) => `Moved the label on ${s}.`,
  MoveName: (s) => `Moved the name of ${s} under its figure.`,
  Widen: (s) => `Widened ${s}.`,
  MakeTaller: (s) => `Made ${s} taller.`,
  SmallerText: (s) => `Made the text in ${s} smaller.`,
  MoveApart: (s) => `Moved ${s} clear.`,
  MoveInside: (s) => `Moved ${s} inside its frame.`,
  Delete: (s) => `Deleted ${s}.`,
  UseTheme: (s) => `Used the theme on ${s}.`,
};

// What Fix All did, by its one action and how many applied.
const DID_MANY: Readonly<Record<CheckFixAction, (n: number) => string>> = {
  Reroute: (n) => `Rerouted ${plural(n, 'arrow')}.`,
  Move: (n) => `Moved ${plural(n, 'box', 'boxes')}.`,
  MoveLabel: (n) => `Moved ${plural(n, 'label')}.`,
  MoveName: (n) => `Moved ${plural(n, 'name')} under their figures.`,
  Widen: (n) => `Widened ${plural(n, 'box', 'boxes')}.`,
  MakeTaller: (n) => `Made ${plural(n, 'box', 'boxes')} taller.`,
  SmallerText: (n) => `Made the text smaller in ${plural(n, 'box', 'boxes')}.`,
  MoveApart: (n) => `Moved ${plural(n, 'box', 'boxes')} clear.`,
  MoveInside: (n) => `Moved ${plural(n, 'box', 'boxes')} inside their frames.`,
  Delete: (n) => `Deleted ${plural(n, 'broken arrow')}.`,
  UseTheme: (n) => `Used the theme on ${plural(n, 'element')}.`,
};

// Straight quotes around a name made curly, as a toast names things ("“Orders”").
const curly = (text: string) => {
  let open = true;
  let out = '';
  for (const ch of text) {
    if (ch === '"') {
      out += open ? '\u201c' : '\u201d';
      open = !open;
    } else out += ch;
  }
  return out;
};

/** The toast's words for one fix, or for Fix All (its actions, how many applied). */
export function fixToastWords(
  fix: { action: CheckFixAction; subject: string } | { actions: CheckFixAction[]; applied: number },
): string {
  if ('subject' in fix) return curly(DID_ONE[fix.action](fix.subject));
  const [only] = fix.actions;
  return fix.actions.length === 1 && only
    ? DID_MANY[only](fix.applied)
    : `Fixed ${plural(fix.applied, 'problem')}.`;
}

type TabId = 'problems' | 'suggestions';

// Up and Down between rows' text buttons, Home and End to the first and last; Tab moves through every control.
function moveBetweenRows(e: KeyboardEvent<HTMLElement>) {
  if (!['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)) return;
  const rows = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-check-row]'));
  const at = rows.indexOf(document.activeElement as HTMLElement);
  if (at < 0 || rows.length === 0) return;
  e.preventDefault();
  const next =
    e.key === 'Home'
      ? 0
      : e.key === 'End'
        ? rows.length - 1
        : Math.min(rows.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1)));
  rows[next]!.focus();
}

const TILE =
  'flex min-h-14 flex-col items-start gap-0.5 rounded-[10px] border-[1.5px] px-2.5 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500';
const TILE_ON =
  'border-brand-500 bg-white text-slate-900 shadow-sm dark:border-brand-400 dark:bg-slate-800 dark:text-slate-50';
const TILE_OFF =
  'border-dashed border-slate-300 text-slate-600 hover:bg-white/70 dark:border-slate-600 dark:text-slate-400 dark:hover:bg-slate-800/60';
const TILE_CLEAR =
  'border-transparent bg-green-50 text-green-800 dark:bg-green-500/15 dark:text-green-300';

function Tile({
  id,
  label,
  count,
  line,
  on,
  clear,
  onChoose,
  onKeyDown,
}: {
  id: TabId;
  label: string;
  count: number;
  line: string;
  on: boolean;
  clear: boolean;
  onChoose: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => void;
}) {
  return (
    <button
      type="button"
      role="tab"
      id={`diagram-check-tab-${id}`}
      aria-selected={on}
      aria-controls="diagram-check-findings"
      tabIndex={on ? 0 : -1}
      data-check-tile={id}
      onClick={onChoose}
      onKeyDown={onKeyDown}
      className={`${TILE} ${clear ? TILE_CLEAR : on ? TILE_ON : TILE_OFF}`}
    >
      <span className="text-[11px] font-semibold uppercase tracking-[0.04em]">{label}</span>
      <span className="flex items-baseline gap-2">
        <span className="text-[22px] font-bold leading-none tabular-nums">{count}</span>
        <span className="text-[11px] leading-none">{line}</span>
      </span>
    </button>
  );
}

export function DiagramCheckTool({ actions }: { actions: DiagramCheckActions }) {
  const checked = useDiagramCheck();
  const [tab, setTab] = useState<TabId>('problems');
  const [openGroups, setOpenGroups] = useState<ReadonlySet<string>>(() => new Set());
  const [describing, setDescribing] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [shown, setShown] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  // Whether this view has seen a problem, so a tab cleared of everything reads All fixed, not Looks good.
  const [sawProblems, setSawProblems] = useState(false);
  const latest = useRef(actions);
  useEffect(() => {
    latest.current = actions;
  });
  useEffect(() => {
    track('UI', 'Opened', 'DiagramCheck');
    // A check of the tab as it is now, rather than one from before the tool opened.
    recheckNow();
  }, []);
  const check = checked && checked.tabId === actions.tab.id ? checked.check : null;
  // A locked element, or one on a locked layer, is never changed by a fix (diagram-check.md "Fixes").
  const { elements, layers } = actions.tab;
  const locked = useMemo(() => lockedElementIds(elements, layers), [elements, layers]);
  if (check && check.problems.length > 0 && !sawProblems) setSawProblems(true);
  const groups = useMemo(
    () =>
      check
        ? { problems: groupFindings(check.problems), suggestions: groupFindings(check.suggestions) }
        : null,
    [check],
  );

  const show = (finding: CheckFinding) => {
    const { tab: t, select, reveal } = latest.current;
    const ids = new Set(finding.elementIds);
    const els = t.elements.filter((el) => ids.has(el.id));
    if (els.length === 0) return;
    setShown(finding.key);
    select(els.map((el) => el.id));
    reveal(contentBounds(els, undefined, t.elements), finding);
  };

  const changed = () => {
    setNotice(CHANGED_NOTICE);
    recheckNow();
  };

  const fix = async (finding: CheckFinding) => {
    const { fix: f } = finding;
    if (!f) return;
    if (f.kind === 'tidy') {
      track('UI', 'Used', 'DiagramCheckFix.TidyUp');
      requestToolsView('tidy-up');
      return;
    }
    const { tab: t, applyFix, commitElements, fixed } = latest.current;
    setBusy(finding.key);
    try {
      const next = await applyFix(t, f.line);
      if (!next) return changed();
      setNotice(null);
      commitElements(() => next);
      fixed(fixToastWords({ action: f.action, subject: f.subject }));
      track('UI', 'Used', `DiagramCheckFix.${f.action}`);
      recheckNow();
    } finally {
      setBusy(null);
    }
  };

  const fixAll = async (group: CheckGroup) => {
    const { tab: t, applyFixes, commitElements, fixed } = latest.current;
    setBusy(group.key);
    try {
      // Only the fixes that may run: one on a locked element is passed over.
      const lines = group.findings.flatMap((f) =>
        f.fix?.kind === 'edit' && fixBlocked(f, handlers) === null ? [f.fix.line] : [],
      );
      const done = await applyFixes(t, lines);
      if (!done) return changed();
      setNotice(null);
      commitElements(() => done.elements);
      fixed(fixToastWords({ actions: group.actions, applied: done.applied }));
      for (const action of group.actions) track('UI', 'Used', `DiagramCheckFix.${action}`);
      recheckNow();
    } finally {
      setBusy(null);
    }
  };

  const save = (finding: CheckFinding, text: string) => {
    const { alt } = finding;
    if (!alt) return;
    setDescribing(null);
    if (alt.target === 'tab') latest.current.setTabDescription(text);
    else {
      const clean = cleanImageAlt(text);
      latest.current.commitElements((els) =>
        els.map((el) => {
          if (el.id !== alt.elementId || el.type !== 'image') return el;
          const { alt: _old, ...rest } = el;
          void _old;
          return clean ? { ...rest, alt: clean } : rest;
        }),
      );
      track('UI', 'Used', 'DiagramCheckAltText');
    }
    recheckNow();
  };

  const formFor = (finding: CheckFinding) => {
    const { alt } = finding;
    if (!alt || describing !== finding.key) return null;
    const write = actions.writeWithAi;
    const image =
      alt.target === 'image'
        ? actions.tab.elements.find((el) => el.id === alt.elementId)
        : undefined;
    const imageId = image?.type === 'image' ? image.imageId : null;
    const writeWithAi =
      write && (alt.target === 'tab' || imageId)
        ? () => write(alt.target === 'tab' ? { kind: 'tab' } : { kind: 'image', imageId: imageId! })
        : null;
    return (
      <AltTextForm
        target={alt.target === 'tab' ? 'tab' : 'picture'}
        initial={alt.target === 'tab' ? (actions.tab.description ?? '') : alt.current}
        writeWithAi={writeWithAi}
        onCancel={() => setDescribing(null)}
        onSave={(text) => save(finding, text)}
      />
    );
  };

  const handlers: RowHandlers = {
    onShow: show,
    onFix: (f) => void fix(f),
    onDescribe: (f) => setDescribing(f.key),
    blocked: actions.blocked,
    locked,
    shown,
    busy,
    formFor,
  };

  if (!check || !groups)
    return (
      <div className="flex flex-col gap-2 px-4 pb-5 pt-2" aria-busy="true">
        <span className="sr-only">Checking this tab</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-9 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
        ))}
      </div>
    );

  if (check.empty)
    return (
      <div className="px-3 pb-5 pt-2">
        <CompactEmptyState
          icon={<CheckIcon size={18} />}
          title="Nothing to check yet"
          description="Draw something and Diagram Check looks at it as you go."
        />
      </div>
    );

  const choose = (next: TabId) => setTab(next);
  // Left and Right (Home, End) move between the two tiles and choose, as a tablist does.
  const onTileKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const next: TabId | null =
      e.key === 'ArrowLeft' || e.key === 'Home'
        ? 'problems'
        : e.key === 'ArrowRight' || e.key === 'End'
          ? 'suggestions'
          : null;
    if (!next) return;
    e.preventDefault();
    setTab(next);
    e.currentTarget.parentElement
      ?.querySelector<HTMLElement>(`[data-check-tile="${next}"]`)
      ?.focus();
  };
  const list = groups[tab];
  const toggle = (key: string) =>
    setOpenGroups((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const clear = check.problems.length === 0;
  const allFixed = clear && sawProblems;

  return (
    <div className="flex flex-col gap-2 px-3 pb-3 pt-1">
      <p role="status" aria-live="polite" className="sr-only">
        {summaryOf(check)}
      </p>
      <div
        role="tablist"
        aria-label="Findings"
        className="grid grid-cols-2 gap-1.5 rounded-[14px] border border-slate-200 bg-slate-50 p-1.5 dark:border-slate-700/70 dark:bg-slate-800/50"
      >
        <Tile
          id="problems"
          label="Problems"
          count={check.problems.length}
          line={problemsLine(check.problems)}
          on={tab === 'problems'}
          clear={clear}
          onChoose={() => choose('problems')}
          onKeyDown={onTileKey}
        />
        <Tile
          id="suggestions"
          label="Suggestions"
          count={check.suggestions.length}
          line={check.suggestions.length ? 'worth a look' : 'none'}
          on={tab === 'suggestions'}
          clear={false}
          onChoose={() => choose('suggestions')}
          onKeyDown={onTileKey}
        />
      </div>
      {notice ? (
        <p role="alert" className="px-2 text-xs text-slate-700 dark:text-slate-300">
          {notice}
        </p>
      ) : null}
      <div
        id="diagram-check-findings"
        role="tabpanel"
        aria-labelledby={`diagram-check-tab-${tab}`}
        className="flex flex-col"
      >
        {list.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 pb-3 pt-4 text-center">
            <IconSlot
              size={44}
              aria-hidden
              className="rounded-full bg-green-50 text-green-700 dark:bg-green-500/15 dark:text-green-300"
            >
              <TickIcon size={22} />
            </IconSlot>
            <p className="text-[15px] font-semibold text-slate-900 dark:text-slate-50">
              {tab === 'suggestions' ? 'Nothing to suggest' : allFixed ? 'All fixed' : 'Looks good'}
            </p>
            <p className="max-w-[17rem] text-[13px] leading-snug text-slate-600 dark:text-slate-400">
              {tab === 'suggestions'
                ? 'Diagram Check has no suggestions for this tab.'
                : allFixed
                  ? 'Every problem on this tab is fixed.'
                  : 'Nothing on this tab needs fixing.'}
            </p>
            {tab === 'problems' && check.suggestions.length ? (
              <button
                type="button"
                onClick={() => setTab('suggestions')}
                className="rounded-md px-2 py-1 text-[13px] font-medium text-brand-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:hover:bg-white/[0.04]"
              >
                Review {plural(check.suggestions.length, 'suggestion')}
              </button>
            ) : null}
          </div>
        ) : (
          <ul
            aria-label={tab === 'problems' ? 'Problems' : 'Suggestions'}
            className="flex flex-col gap-0.5"
            onKeyDown={moveBetweenRows}
          >
            {list.map((group) =>
              group.findings.length === 1 ? (
                <CheckFindingRow key={group.key} finding={group.findings[0]!} handlers={handlers} />
              ) : (
                <CheckGroupRow
                  key={group.key}
                  group={group}
                  handlers={handlers}
                  open={openGroups.has(group.key)}
                  onToggle={() => toggle(group.key)}
                  onFixAll={(g) => void fixAll(g)}
                />
              ),
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
