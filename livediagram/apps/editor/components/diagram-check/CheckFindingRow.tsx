'use client';

// Diagram Check's rows (docs/specs/008-canvas/diagram-check.md "What it shows", "Keyboard and screen readers"): the
// severity mark; a finding alone, its sentence a button that selects what it names, any advice, and its Fix, Tidy Up
// or Describe on the right; and a group of one kind, its title folding open to a row per element with Fix All beside.

import { useState, type ReactNode } from 'react';
import { TidyUpIcon } from '@livediagram/ui';
import {
  canFixAll,
  CHECK_FIX_LABELS,
  CHECK_GROUP_SHOWN,
  type CheckFinding,
  type CheckGroup,
} from '@livediagram/diagram-lint';
import {
  lucideChevronDown,
  lucideCircleAlert,
  lucideLightbulb,
  lucideTriangleAlert,
} from '@liveworkspace/icons/lucide';
import { Button, IconSlot, lucideGlyph } from '@liveworkspace/ui';

const AlertIcon = /* @__PURE__ */ lucideGlyph(lucideCircleAlert, 14);
const WarnIcon = /* @__PURE__ */ lucideGlyph(lucideTriangleAlert, 14);
const IdeaIcon = /* @__PURE__ */ lucideGlyph(lucideLightbulb, 14);
const ChevronIcon = /* @__PURE__ */ lucideGlyph(lucideChevronDown, 14);

type Severity = CheckFinding['severity'];

const MARK: Record<Severity, { tint: string; word: string; Icon: typeof AlertIcon }> = {
  error: {
    tint: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
    word: 'Problem',
    Icon: AlertIcon,
  },
  warning: {
    tint: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300',
    word: 'Problem',
    Icon: WarnIcon,
  },
  info: {
    tint: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300',
    word: 'Suggestion',
    Icon: IdeaIcon,
  },
};

/** The spoken word for a severity: "Problem" or "Suggestion". */
export const severityWord = (severity: Severity) => MARK[severity].word;

/** The severity mark: a small rounded square holding its glyph, so colour is never the only sign. */
export function SeverityMark({ severity }: { severity: Severity }) {
  const { tint, Icon } = MARK[severity];
  return (
    <IconSlot size={20} aria-hidden className={`rounded-md ${tint}`}>
      <Icon size={14} />
    </IconSlot>
  );
}

/** The Fix button's words and its spoken name. */
export function fixWords(finding: CheckFinding): { label: string; name: string } | null {
  const { fix } = finding;
  if (fix?.kind === 'tidy') return { label: 'Tidy Up', name: 'Open Tidy Up' };
  if (fix?.kind === 'edit') {
    const label = CHECK_FIX_LABELS[fix.action];
    return { label, name: `${label} ${fix.subject}` };
  }
  return null;
}

/** Fix All's spoken name: the group's one action and its count, else "Fix all". */
export function fixAllName(group: CheckGroup): string {
  const [only] = group.actions;
  const n = group.lines.length;
  return group.actions.length === 1 && only
    ? `${CHECK_FIX_LABELS[only]} on all ${n}`
    : `Fix all ${n}`;
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;

/** A group's count line: "19 suggestions", "2 problems". */
export const groupCountWords = (group: CheckGroup) =>
  plural(group.findings.length, group.severity === 'info' ? 'suggestion' : 'problem');

export type RowHandlers = {
  onShow: (finding: CheckFinding) => void;
  onFix: (finding: CheckFinding) => void;
  onDescribe: (finding: CheckFinding) => void;
  /** Why every Fix is disabled ("This tab is locked."), or null. */
  blocked: string | null;
  /** The tab's locked elements, each one's own lock or its layer's: a fix or description that would change one is
   *  held. */
  locked: ReadonlySet<string>;
  /** The key of the finding whose elements the canvas shows, or null. */
  shown: string | null;
  /** The key of the finding or group being fixed, or null. */
  busy: string | null;
  /** The field a description opens, while it is open. */
  formFor: (finding: CheckFinding) => ReactNode;
};

export const ELEMENT_LOCKED_NOTICE = 'This element is locked.';

/** Why a finding's Fix or Describe is disabled (docs/specs/008-canvas/diagram-check.md "Fixes"): the tab's lock, or
 *  the lock on the element it would change. Null when it may run. */
export function fixBlocked(finding: CheckFinding, handlers: RowHandlers): string | null {
  if (handlers.blocked !== null) return handlers.blocked;
  const id =
    finding.fix?.kind === 'edit'
      ? finding.fix.elementId
      : finding.alt?.target === 'image'
        ? finding.alt.elementId
        : null;
  return id !== null && handlers.locked.has(id) ? ELEMENT_LOCKED_NOTICE : null;
}

const ROW_TEXT =
  'min-w-0 rounded-sm text-left text-[13px] leading-snug text-slate-800 hover:text-brand-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-100 dark:hover:text-brand-200';
const SHOWN = 'bg-brand-50 dark:bg-brand-500/15';

function FixButton({
  finding,
  handlers,
  compact = false,
}: {
  finding: CheckFinding;
  handlers: RowHandlers;
  compact?: boolean;
}) {
  const words = fixWords(finding);
  const { busy } = handlers;
  const blocked = fixBlocked(finding, handlers);
  if (words) {
    const fixing = busy === finding.key;
    return (
      <Button
        type="button"
        variant="secondary"
        size="xs"
        className={`shrink-0 whitespace-nowrap ${compact ? '' : 'mt-px'}`}
        aria-label={words.name}
        title={blocked ?? undefined}
        disabled={(blocked !== null && finding.fix?.kind === 'edit') || busy !== null}
        onClick={() => handlers.onFix(finding)}
      >
        {finding.fix?.kind === 'tidy' ? <TidyUpIcon size={14} /> : null}
        {fixing ? 'Fixing…' : words.label}
      </Button>
    );
  }
  if (finding.alt && !handlers.formFor(finding))
    return (
      <Button
        type="button"
        variant="secondary"
        size="xs"
        className={`shrink-0 whitespace-nowrap ${compact ? '' : 'mt-px'}`}
        aria-label={finding.alt.target === 'tab' ? 'Describe this tab' : 'Describe this picture'}
        disabled={blocked !== null}
        title={blocked ?? undefined}
        onClick={() => handlers.onDescribe(finding)}
      >
        Describe
      </Button>
    );
  return null;
}

/** A finding alone: its mark, its sentence and advice, its fix. */
export function CheckFindingRow({
  finding,
  handlers,
}: {
  finding: CheckFinding;
  handlers: RowHandlers;
}) {
  const word = severityWord(finding.severity);
  const canShow = finding.elementIds.length > 0;
  const form = handlers.formFor(finding);
  return (
    <li
      data-check-finding={finding.key}
      className={`flex flex-col rounded-lg px-2 py-2 ${handlers.shown === finding.key ? SHOWN : 'hover:bg-slate-50 dark:hover:bg-white/[0.04]'}`}
    >
      <div className="flex items-start gap-2.5">
        <SeverityMark severity={finding.severity} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5 pt-px">
          {canShow ? (
            <button
              type="button"
              data-check-row=""
              aria-label={`${word}: ${finding.text}`}
              aria-current={handlers.shown === finding.key ? 'true' : undefined}
              onClick={() => handlers.onShow(finding)}
              className={ROW_TEXT}
            >
              {finding.text}
            </button>
          ) : (
            <p className="min-w-0 text-left text-[13px] leading-snug text-slate-800 dark:text-slate-100">
              <span className="sr-only">{word}: </span>
              {finding.text}
            </p>
          )}
          {finding.advice ? (
            <p className="text-xs leading-snug text-slate-600 dark:text-slate-400">
              {finding.advice}
            </p>
          ) : null}
        </div>
        <FixButton finding={finding} handlers={handlers} />
      </div>
      {form ? <div className="pl-[30px]">{form}</div> : null}
    </li>
  );
}

/** A group of one kind: its title and count, Fix All, and the rows it folds. */
export function CheckGroupRow({
  group,
  handlers,
  open,
  onToggle,
  onFixAll,
}: {
  group: CheckGroup;
  handlers: RowHandlers;
  open: boolean;
  onToggle: () => void;
  onFixAll: (group: CheckGroup) => void;
}) {
  const [all, setAll] = useState(false);
  const count = groupCountWords(group);
  const shown = all ? group.findings : group.findings.slice(0, CHECK_GROUP_SHOWN);
  const rest = group.findings.length - shown.length;
  const fixingAll = handlers.busy === group.key;
  // Fix All runs the group's fixes that may run, so it is held only when none may: the tab locked, or every one's
  // element locked.
  const allBlocked = group.findings.every(
    (f) => f.fix?.kind !== 'edit' || fixBlocked(f, handlers) !== null,
  )
    ? (handlers.blocked ?? ELEMENT_LOCKED_NOTICE)
    : null;
  return (
    <li data-check-group={group.kind} className="flex flex-col rounded-lg">
      <div className="flex items-start gap-2.5 rounded-lg px-2 py-2 hover:bg-slate-50 dark:hover:bg-white/[0.04]">
        <SeverityMark severity={group.severity} />
        <button
          type="button"
          data-check-row=""
          aria-expanded={open}
          aria-label={`${group.title}, ${count}`}
          onClick={onToggle}
          className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-sm pt-px text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          <span className="text-[13px] font-medium leading-snug text-slate-900 dark:text-slate-50">
            {group.title}
          </span>
          <span className="flex items-center gap-1 text-xs leading-snug text-slate-600 dark:text-slate-400">
            {count}
            <span
              aria-hidden
              className={`transition-transform duration-micro motion-reduce:transition-none ${open ? '' : '-rotate-90'}`}
            >
              <ChevronIcon size={14} />
            </span>
          </span>
        </button>
        {canFixAll(group) ? (
          <Button
            type="button"
            variant="secondary"
            size="xs"
            className="mt-px shrink-0 whitespace-nowrap"
            aria-label={fixAllName(group)}
            title={allBlocked ?? undefined}
            disabled={allBlocked !== null || handlers.busy !== null}
            onClick={() => onFixAll(group)}
          >
            {fixingAll ? 'Fixing…' : 'Fix All'}
          </Button>
        ) : null}
      </div>
      {open ? (
        <ul aria-label={group.title} className="mb-1 flex flex-col pl-[30px]">
          {shown.map((finding) => {
            const form = handlers.formFor(finding);
            const on = handlers.shown === finding.key;
            return (
              <li
                key={finding.key}
                data-check-finding={finding.key}
                className={`flex flex-col rounded-lg px-2 py-1 ${on ? SHOWN : 'hover:bg-slate-50 dark:hover:bg-white/[0.04]'}`}
              >
                <div className="flex min-h-8 items-center gap-2">
                  {finding.elementIds.length ? (
                    <button
                      type="button"
                      data-check-row=""
                      aria-label={`${severityWord(finding.severity)}: ${finding.text}`}
                      aria-current={on ? 'true' : undefined}
                      onClick={() => handlers.onShow(finding)}
                      className={`${ROW_TEXT} line-clamp-2 flex-1`}
                    >
                      {finding.subject}
                    </button>
                  ) : (
                    <p className="line-clamp-2 min-w-0 flex-1 text-[13px] text-slate-800 dark:text-slate-100">
                      {finding.subject}
                    </p>
                  )}
                  <FixButton finding={finding} handlers={handlers} compact />
                </div>
                {form}
              </li>
            );
          })}
          {rest > 0 ? (
            <li>
              <button
                type="button"
                onClick={() => setAll(true)}
                className="rounded-md px-2 py-1.5 text-left text-[13px] font-medium text-brand-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:hover:bg-white/[0.04]"
              >
                Show {rest} more
              </button>
            </li>
          ) : null}
        </ul>
      ) : null}
    </li>
  );
}
