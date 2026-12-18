'use client';

// Diagram Check's view inside Tools (docs/specs/008-canvas/diagram-check.md "What it shows", "Fixes", "Alt text",
// "Keyboard and screen readers"): the summary line or Looks good, the problems with their Fix and Tidy Up buttons,
// the Suggestions folded under them, and a description's field opened in place.

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { lucideCheck, lucideChevronDown } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@liveworkspace/ui';
import { requestToolsView } from '@liveworkspace/workbench/components/chrome/tools-door';
import type { CheckFinding, DiagramCheck } from '@livediagram/diagram-lint';
import { contentBounds, type Element, type Tab } from '@livediagram/document';
import { cleanImageAlt } from '@liveworkspace/element-model/image-alt';
import { track } from '@/lib/telemetry';
import { AltTextForm } from './AltTextForm';
import { CheckFindingRow } from './CheckFindingRow';
import { recheckNow, useDiagramCheck } from './diagram-check-store';

const TickIcon = /* @__PURE__ */ lucideGlyph(lucideCheck, 20);
const ChevronIcon = /* @__PURE__ */ lucideGlyph(lucideChevronDown, 14);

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
  reveal: (bounds: { x: number; y: number; w: number; h: number }) => void;
  /** Runs a fix line on the tab: its elements after, or null when it no longer applies. */
  applyFix: (tab: Tab, line: string) => Promise<Element[] | null>;
  /** Write with AI for a picture or the tab, or null where it is not offered. */
  writeWithAi:
    ((target: { kind: 'tab' } | { kind: 'image'; imageId: string }) => Promise<string>) | null;
};

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** The summary line: "2 problems, 3 suggestions"; "No problems, 1 suggestion". */
export function summaryOf(check: DiagramCheck): string {
  const problems = check.problems.length ? plural(check.problems.length, 'problem') : 'No problems';
  return check.suggestions.length
    ? `${problems}, ${plural(check.suggestions.length, 'suggestion')}`
    : problems;
}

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

export function DiagramCheckTool({ actions }: { actions: DiagramCheckActions }) {
  const checked = useDiagramCheck();
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const [describing, setDescribing] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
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

  const show = (finding: CheckFinding) => {
    const { tab, select, reveal } = latest.current;
    const ids = new Set(finding.elementIds);
    const els = tab.elements.filter((el) => ids.has(el.id));
    if (els.length === 0) return;
    select(els.map((el) => el.id));
    reveal(contentBounds(els, undefined, tab.elements));
  };

  const fix = async (finding: CheckFinding) => {
    const { fix: f } = finding;
    if (!f) return;
    if (f.kind === 'tidy') {
      track('UI', 'Used', 'DiagramCheckFix.TidyUp');
      requestToolsView('tidy-up');
      return;
    }
    const { tab, applyFix, commitElements } = latest.current;
    const next = await applyFix(tab, f.line);
    if (!next) {
      setNotice(CHANGED_NOTICE);
      recheckNow();
      return;
    }
    setNotice(null);
    commitElements(() => next);
    track('UI', 'Used', `DiagramCheckFix.${f.action}`);
    recheckNow();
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

  const row = (finding: CheckFinding) => (
    <CheckFindingRow
      key={finding.key}
      finding={finding}
      blocked={actions.blocked}
      onShow={show}
      onFix={(f) => void fix(f)}
      onDescribe={(f) => setDescribing(f.key)}
      form={formFor(finding)}
    />
  );

  if (!check)
    return (
      <div className="flex flex-col gap-2 px-4 pb-5 pt-2" aria-busy="true">
        <span className="sr-only">Checking this tab</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-9 animate-pulse rounded-lg bg-slate-100 dark:bg-slate-800" />
        ))}
      </div>
    );

  const clean = check.problems.length === 0;
  return (
    <div className="flex flex-col gap-3 px-3 pb-4 pt-1">
      {clean ? (
        <div className="flex items-center gap-3 rounded-xl bg-emerald-50 px-3 py-3 dark:bg-emerald-500/10">
          {check.empty ? null : (
            <span
              aria-hidden
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-emerald-950"
            >
              <TickIcon size={20} />
            </span>
          )}
          <div className="flex min-w-0 flex-col" role="status" aria-live="polite">
            <span className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">
              {check.empty ? 'Nothing to check yet.' : 'Looks good'}
            </span>
            <span className="text-xs text-emerald-800 dark:text-emerald-200">
              {check.empty
                ? 'Draw something and Diagram Check looks at it as you go.'
                : check.suggestions.length
                  ? `Nothing on this tab needs fixing. ${plural(check.suggestions.length, 'suggestion')} below.`
                  : 'Nothing on this tab needs fixing.'}
            </span>
          </div>
        </div>
      ) : (
        <p
          role="status"
          aria-live="polite"
          className="px-2 text-sm font-semibold text-slate-900 dark:text-slate-50"
        >
          {summaryOf(check)}
        </p>
      )}
      {notice ? (
        <p role="alert" className="px-2 text-xs text-slate-700 dark:text-slate-300">
          {notice}
        </p>
      ) : null}
      {clean ? null : (
        <ul aria-label="Problems" className="flex flex-col" onKeyDown={moveBetweenRows}>
          {check.problems.map(row)}
        </ul>
      )}
      {check.suggestions.length ? (
        <section className="border-t border-slate-100 pt-2 dark:border-slate-800">
          <button
            type="button"
            aria-expanded={suggestionsOpen}
            onClick={() => setSuggestionsOpen((o) => !o)}
            className="flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-left text-xs font-semibold text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-300 dark:hover:bg-white/[0.04]"
          >
            <span
              aria-hidden
              className={`transition-transform duration-micro motion-reduce:transition-none ${suggestionsOpen ? '' : '-rotate-90'}`}
            >
              <ChevronIcon size={14} />
            </span>
            Suggestions ({check.suggestions.length})
          </button>
          {suggestionsOpen ? (
            <ul aria-label="Suggestions" className="flex flex-col" onKeyDown={moveBetweenRows}>
              {check.suggestions.map(row)}
            </ul>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
