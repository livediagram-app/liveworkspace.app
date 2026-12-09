'use client';

// The set-up's Outcomes (docs/specs/026-plan/session-tabs.md "Making one", "Bug Triage"): where the kind's completing
// outcome (When Refined, Committed, Accepted) moves each picked type's cards, and for a kind with a closing outcome
// where When Closed moves them. Each row's picker starts on Next Stage (Close Stage), naming the stage it reaches when
// every ticked stage of the type leads to the same one ("Next Stage (To Do)").
import { typeStatusesOf, type ItemTypeDef, type SessionStageInfo } from '@liveplanner/items';
import type { SessionSetup } from '@liveplanner/project';
import { Select } from '@liveworkspace/ui';
import { SETUP_LABEL, SetupGroup } from './SetupGroup';
import { NEXT, withTarget } from './setup-edits';
import { nextStageHint } from './setup-words';

type Outcome = {
  heading: string;
  key: 'targets' | 'closeTargets';
  first: string;
  closing: boolean;
};

export function OutcomesGroup({
  id,
  setup,
  picked,
  types,
  planStatuses,
  info,
  targetHeading,
  closeHeading,
  changed,
  onChange,
}: {
  id: string;
  setup: SessionSetup;
  picked: readonly ItemTypeDef[];
  types: readonly ItemTypeDef[];
  planStatuses: readonly string[];
  // The plan's stage names and phases and the kind's passed stages, as Next Stage reads them.
  info: SessionStageInfo;
  targetHeading: string;
  // A kind with a closing outcome (Bug Triage): its When Closed.
  closeHeading?: string | undefined;
  changed: boolean;
  onChange: (change: (s: SessionSetup) => SessionSetup) => void;
}) {
  const nameOf = (s: string) => info.names?.get(s) ?? s;
  const outcomes: Outcome[] = [
    { heading: targetHeading, key: 'targets', first: 'Next Stage', closing: false },
    ...(closeHeading
      ? [
          {
            heading: closeHeading,
            key: 'closeTargets' as const,
            first: 'Close Stage',
            closing: true,
          },
        ]
      : []),
  ];
  // One outcome: rows name the type; two: rows name the outcome, the picker the type.
  const byOutcome = outcomes.length > 1;
  return (
    <SetupGroup
      id={id}
      glyph="outcomes"
      title="Outcomes"
      hint={byOutcome ? undefined : `${targetHeading}, each type moves to`}
      changed={changed}
    >
      <div
        className={`grid items-center gap-x-2.5 gap-y-2 ${
          byOutcome
            ? 'grid-cols-[minmax(0,8.5rem)_minmax(0,1fr)]'
            : 'grid-cols-[minmax(0,7.5rem)_minmax(0,1fr)]'
        }`}
      >
        {outcomes.flatMap((o) =>
          picked.map((t, at) => {
            const hint = nextStageHint({
              type: t,
              ticked: setup.statuses,
              types,
              planStatuses,
              info,
              closing: o.closing,
            });
            return (
              <TargetRow
                key={`${o.key}-${t.id}`}
                // Named apart for a screen reader, whichever words the row shows.
                headingId={`${id}-${o.key}`}
                heading={byOutcome ? (at === 0 ? o.heading : '') : null}
                type={t}
                stages={typeStatusesOf(t, planStatuses)}
                nameOf={nameOf}
                value={setup[o.key]?.[t.id] ?? NEXT}
                first={hint ? `${o.first} (${nameOf(hint)})` : o.first}
                typed={byOutcome}
                closing={o.closing}
                onPick={(stage) => onChange((s) => withTarget(s, t.id, stage, o.key))}
              />
            );
          }),
        )}
      </div>
    </SetupGroup>
  );
}

function TargetRow({
  headingId,
  heading,
  type,
  stages,
  nameOf,
  value,
  first,
  typed,
  closing,
  onPick,
}: {
  headingId: string;
  // The outcome's name on its first row ('' on the rest), or null when the rows name the type.
  heading: string | null;
  type: ItemTypeDef;
  stages: readonly string[];
  nameOf: (s: string) => string;
  value: string;
  // The default choice's words: Next Stage, or a closing outcome's Close Stage, with the stage it reaches.
  first: string;
  // The picker's choices say the type ("Bug moves to Next Stage").
  typed: boolean;
  closing: boolean;
  onPick: (stage: string) => void;
}) {
  const say = (words: string) => (typed ? `${type.label} moves to ${words}` : words);
  return (
    <>
      {heading === null ? (
        <span className="inline-flex min-w-0 items-center gap-2 text-[13px] font-semibold text-slate-800 dark:text-slate-100">
          <span
            aria-hidden
            className="size-2.5 shrink-0 rounded-full"
            style={{ backgroundColor: type.color }}
          />
          <span className="truncate">{type.label}</span>
        </span>
      ) : heading ? (
        <h4 id={headingId} className={`${SETUP_LABEL} font-normal`}>
          {heading}
        </h4>
      ) : (
        <span aria-hidden />
      )}
      <Select
        aria-label={`${type.label} cards move to${closing ? ' when closed' : ''}`}
        value={value}
        onChange={(e) => onPick(e.target.value)}
        selectClassName="h-9 text-[13px]"
      >
        <option value={NEXT}>{say(first)}</option>
        {stages.map((s) => (
          <option key={s} value={s}>
            {say(nameOf(s))}
          </option>
        ))}
      </Select>
    </>
  );
}
