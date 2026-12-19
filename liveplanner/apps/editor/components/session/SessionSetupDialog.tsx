'use client';

// Set Up a session, and Session Settings (docs/specs/026-plan/session-tabs.md "Making one" and each kind's): a wide
// centred dialog with an illustrated header, the set-up on the left in four groups (Cards, Order or Stand-up's People
// Order, Outcomes, Limits) and the real queue on the right, redrawn as each choice changes. Below 1024 px the queue
// folds into a bar at the set-up's foot; on a phone the sheet switches between Set-up and Queue tabs. Start Session
// makes the tab a Session tab (Start Anyway, said so, when no card matches yet); opened from Session Settings it marks
// each changed group, leads the queue with the decided cards and saves in place.
import { useId, useMemo, useState } from 'react';
import {
  boardOrder,
  itemAssignee,
  sessionQueue,
  standupPeople,
  standupSeed,
  type Item,
  type SessionKindId,
} from '@liveplanner/items';
import { SESSION_KINDS, type SessionDecision, type SessionSetup } from '@liveplanner/project';
import { Button } from '@liveworkspace/ui';
import { HeroDialogHeader } from '@liveworkspace/ui/dialog-hero';
import { Dialog } from '@liveworkspace/workbench/components/dialogs/Dialog';
import { DialogTabs } from '@liveworkspace/workbench/components/dialogs/DialogTabs';
import { cardRefIn } from '@/components/plan/card-ref';
import { PersonDisc } from '@/components/plan/PersonDisc';
import { ChoicePills } from '@/components/primitives/ChoicePills';
import { HelpArticleLink } from '@/components/primitives/HelpArticleLink';
import type { PlanContextValue } from '@/components/plan/PlanContext';
import { track } from '@/lib/telemetry';
import { rangeWords, stageCounts, stagesFor } from './session-setup';
import { SESSION_KIND_LOOKS } from './session-kinds';
import { sessionHeroArt } from './SessionHeroArt';
import { NoEstimateNote } from './planning/CapacityPart';
import { EstimatePill } from './planning/EstimateStrip';
import { DoneRangePart, PresenterPart } from './review/ReviewSetupParts';
import { PeopleOrderPart } from './standup/PeopleOrderPart';
import { PriorityPill } from './triage/PriorityPill';
import { LimitsGroup } from './setup/LimitsGroup';
import { OrderGroup } from './setup/OrderGroup';
import { OutcomesGroup } from './setup/OutcomesGroup';
import {
  QueueBar,
  QueueEmpty,
  QueueList,
  QueuePane,
  type QueueHead,
  type QueueRows,
} from './setup/QueueParts';
import { SETUP_HINT, SetupGroup } from './setup/SetupGroup';
import { StageChecklist } from './setup/StageChecklist';
import { toggled } from './setup/setup-edits';
import {
  changedGroups,
  countWord,
  fullestStage,
  orList,
  orderWords,
  queuePoints,
  saveLine,
  settingsLine,
  stageChanged,
  startLine,
} from './setup/setup-words';

const ALERT = 'text-[12px] font-semibold text-red-700 dark:text-red-400';
const PEOPLE_ORDER_WORDS = {
  board: 'Board Order',
  alphabetical: 'Alphabetical',
  shuffled: 'Shuffled Daily',
} as const;

export function SessionSetupDialog({
  sessionKind,
  initial,
  plan,
  settings,
  lastReviewAt = null,
  decided,
  renames = false,
  tabId = '',
  onDone,
  onClose,
}: {
  sessionKind: SessionKindId;
  initial: SessionSetup;
  plan: Pick<PlanContextValue, 'items' | 'types' | 'statusNames' | 'statusPhases'>;
  // Opened from Session Settings: saves in place rather than starting.
  settings: boolean;
  // Sprint Review: when another review session last decided a card (its Since Last Review chip), or null.
  lastReviewAt?: number | null;
  // Session Settings: what the session has decided, so the queue leads with those cards.
  decided?: Readonly<Record<string, SessionDecision>> | undefined;
  // Set Up: the tab still has its default name, so Start Session names it for the kind.
  renames?: boolean;
  // The tab, seeding Stand-up's Shuffled Daily as the session will.
  tabId?: string;
  onDone: (setup: SessionSetup) => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const look = SESSION_KIND_LOOKS[sessionKind];
  const kind = SESSION_KINDS[sessionKind];
  const tallies = kind.tally === 'estimate';
  // Sprint Review: Reviewed moves nothing (no When part), and it reads finished work in a done range.
  const stays = !!kind.stays;
  const archived = !!kind.archived;
  // Stand-up: grouped by person, so People Order stands in for Order and the timebox is per person.
  const byPerson = kind.grouping === 'person';
  const { items, types, statusNames } = plan;
  const planStatuses = useMemo(() => [...statusNames.keys()], [statusNames]);
  const [setup, setSetup] = useState<SessionSetup>(initial);
  const [tab, setTab] = useState<'setup' | 'queue'>('setup');
  const [barOpen, setBarOpen] = useState(false);
  const [now] = useState(() => Date.now());
  const picked = types.filter((t) => setup.typeIds.includes(t.id));
  const stages = stagesFor(setup.typeIds, types, planStatuses);
  const counts = useMemo(
    () => stageCounts(items.values(), setup.typeIds, archived),
    [items, setup.typeIds, archived],
  );
  const nameOf = (s: string) => statusNames.get(s) ?? s;
  const queue = useMemo(
    () => sessionQueue({ items: items.values(), types, pick: { ...setup, archived }, decided }),
    [items, types, setup, archived, decided],
  );
  // Session Settings: the cards the set-up it opened on had still to go, for "N of them new".
  const wasToGo = useMemo(
    () =>
      settings
        ? new Set(
            sessionQueue({
              items: items.values(),
              types,
              pick: { ...initial, archived },
              decided,
            }).toGo.map((i) => i.id),
          )
        : null,
    [settings, items, types, initial, archived, decided],
  );
  const people = useMemo(
    () =>
      byPerson
        ? standupPeople(boardOrder([...queue.decided, ...queue.toGo], planStatuses), {
            order: setup.personOrder,
            seed: standupSeed(tabId, now),
          })
        : undefined,
    [byPerson, queue, planStatuses, setup.personOrder, tabId, now],
  );
  const changed = settings ? changedGroups(initial, setup) : new Set<string>();
  const hasTypes = types.length > 0;
  const ready = setup.typeIds.length > 0 && setup.statuses.length > 0;
  const toGo = queue.toGo.length;
  const refOf = cardRefIn(types);
  const tickedNames = setup.statuses.map(nameOf);
  const add = fullestStage(stages, setup.statuses, counts);
  const minutes = setup.timeboxMs ? Math.round(setup.timeboxMs / 60_000) : 0;

  // The queue's head and lines.
  const { points, unestimated } = queuePoints(queue.toGo);
  const lineParts = byPerson
    ? [`${countWord(toGo, 'card', 'cards')}, ${PEOPLE_ORDER_WORDS[setup.personOrder ?? 'board']}.`]
    : [`${orderWords(setup.sortBy, types)}.`];
  const range = archived ? rangeWords(setup) : '';
  if (range) lineParts.push(`Finished ${range}.`);
  if (tallies && unestimated)
    lineParts.push(`${countWord(unestimated, 'card has', 'cards have')} no estimate.`);
  const head: QueueHead = {
    count: byPerson ? (people?.length ?? 0) : toGo,
    noun: byPerson ? ['person', 'people'] : ['card', 'cards'],
    points: tallies
      ? [points, setup.capacity ? `of ${setup.capacity} points` : 'points']
      : undefined,
    line: ready ? lineParts.join(' ') : '',
    decided: queue.decided.length,
  };
  const rows: QueueRows = {
    decided: queue.decided,
    toGo: queue.toGo,
    outcomeOf: (id) => decided?.[id]?.outcome,
    people,
  };
  const more = `Cards moved into ${orList(tickedNames)} later join at the end.`;
  const pill = tallies
    ? (item: Item) => <EstimatePill item={item} />
    : sessionKind === 'triage'
      ? (item: Item) => <PriorityPill item={item} />
      : archived && setup.presenter !== 'none'
        ? (item: Item) => {
            const who = itemAssignee(item);
            return who ? <PersonDisc person={who} label={`Presented by ${who.name}`} /> : null;
          }
        : undefined;
  const addStage = add
    ? {
        label: `Add ${nameOf(add.stage)}`,
        onAdd: () => {
          track('Plan', 'Used', 'SessionStageAdded');
          setSetup((s) => ({ ...s, statuses: [...s.statuses, add.stage] }));
        },
      }
    : undefined;
  const empty = !hasTypes ? (
    <QueueEmpty title="Nothing to queue yet" line="A session runs on a board’s cards." />
  ) : !ready ? (
    <QueueEmpty title="Nothing queued yet" line="Pick a card type and a stage to see the cards." />
  ) : !toGo && !queue.decided.length ? (
    <QueueEmpty
      title={`No cards in ${orList(tickedNames)} yet`}
      line={`${settings ? 'Cards' : 'Start anyway and cards'} moved into ${orList(tickedNames)} join as they arrive${
        add ? `, or add ${nameOf(add.stage)}’s ${add.count}.` : '.'
      }`}
      add={addStage}
    />
  ) : null;
  const list = <QueueList rows={rows} types={types} aside={pill} more={more} />;

  // The footer and its button.
  const fresh = wasToGo ? queue.toGo.filter((i) => !wasToGo.has(i.id)).length : 0;
  const line = settings
    ? ready
      ? saveLine(changed.size, toGo)
      : 'No cards queued'
    : startLine({
        ready,
        hasTypes,
        toGo,
        firstRef: queue.toGo[0] ? refOf(queue.toGo[0]) : null,
        kindLabel: kind.label,
        renames,
        capped: queue.capped,
        people: people
          ? {
              count: people.length,
              unassigned: people.some((p) => p.person === null),
              minutes,
            }
          : undefined,
      });
  const can = hasTypes && ready && (!settings || changed.size > 0);
  const startAnyway = !settings && ready && !toGo;
  const press = () => {
    if (!can) return;
    if (startAnyway) track('Plan', 'Used', 'SessionStartAnyway');
    onDone(setup);
  };
  const countLabel = countWord(head.count, head.noun[0], head.noun[1]);
  const barLine = settings
    ? `${toGo} to go${fresh ? `, ${fresh} of them new` : ''}`
    : `${countLabel}${byPerson ? '' : `, ${orderWords(setup.sortBy, types)}`}`;

  return (
    <Dialog
      open
      onClose={onClose}
      titleId={titleId}
      size="3xl"
      phoneSheet="tall"
      className="max-h-[calc(100dvh-2rem)] overflow-hidden sm:h-[min(53.25rem,calc(100dvh-2rem))]"
    >
      <HeroDialogHeader
        art={sessionHeroArt}
        titleId={titleId}
        title={settings ? 'Session Settings' : look.setupTitle}
        subtitle={
          settings ? (
            settingsLine(kind.label, queue.decided.length, queue.decided.length + toGo)
          ) : (
            <>
              <span className="max-sm:hidden">{look.setupLine}</span>
              <span className="sm:hidden">{look.setupShort}</span>
            </>
          )
        }
        help={<HelpArticleLink article="planSessionSetup" variant="header" />}
        onClose={onClose}
      />
      <div className="sm:hidden">
        <DialogTabs
          tabs={['setup', 'queue'] as const}
          labels={{ setup: 'Set-up', queue: `Queue · ${countLabel}` }}
          value={tab}
          onChange={setTab}
          idPrefix={titleId}
          ariaLabel="Set-up or Queue"
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_23.75rem]">
        <div
          id={`${titleId}-panel-setup`}
          className={`scrollbar-slim flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6 sm:py-5 ${
            tab === 'setup' ? '' : 'max-sm:hidden'
          }`}
        >
          <SetupGroup
            id={`${titleId}-cards`}
            glyph="cards"
            title="Cards"
            changed={changed.has('cards')}
          >
            {hasTypes ? (
              <>
                <ChoicePills
                  label="Card types"
                  data="session-types"
                  pills={types.map((t) => ({
                    id: t.id,
                    label: t.label,
                    icon: (
                      <span
                        className="size-2.5 rounded-full"
                        style={{ backgroundColor: t.color }}
                      />
                    ),
                  }))}
                  pressed={(id) => setup.typeIds.includes(id)}
                  onPick={(id) =>
                    setSetup((s) => {
                      const typeIds = toggled(s.typeIds, id);
                      // A stage no picked type uses any more leaves the set-up with it.
                      const offered = new Set(stagesFor(typeIds, types, planStatuses));
                      return { ...s, typeIds, statuses: s.statuses.filter((x) => offered.has(x)) };
                    })
                  }
                />
                {tallies ? <NoEstimateNote picked={picked} /> : null}
                {stages.length ? (
                  <StageChecklist
                    label={look.stagesHeading}
                    stages={stages}
                    nameOf={nameOf}
                    counts={counts}
                    ticked={(s) => setup.statuses.includes(s)}
                    changed={(s) => settings && stageChanged(initial, setup, s)}
                    invalid={!setup.statuses.length}
                    onToggle={(s) => setSetup((x) => ({ ...x, statuses: toggled(x.statuses, s) }))}
                  />
                ) : null}
                {!setup.typeIds.length ? (
                  <p role="alert" className={ALERT}>
                    Pick at least one card type to fill the queue.
                  </p>
                ) : !setup.statuses.length ? (
                  <p role="alert" className={ALERT}>
                    Pick at least one stage to fill the queue.
                  </p>
                ) : null}
                {archived ? (
                  <DoneRangePart setup={setup} lastReviewAt={lastReviewAt} onChange={setSetup} />
                ) : null}
              </>
            ) : (
              <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center dark:border-slate-600">
                <p className="text-[14px] font-bold text-slate-900 dark:text-slate-50">
                  This plan has no cards to walk through
                </p>
                <p className={SETUP_HINT}>
                  A session runs on a board’s cards. Add a board first, then come back to Sessions.
                </p>
                <Button variant="secondary" size="sm" onClick={onClose}>
                  Add a Board
                </Button>
              </div>
            )}
          </SetupGroup>
          {hasTypes ? (
            <>
              {byPerson ? (
                <PeopleOrderPart
                  id={`${titleId}-people`}
                  setup={setup}
                  changed={changed.has('order')}
                  onChange={setSetup}
                />
              ) : (
                <OrderGroup
                  id={`${titleId}-order`}
                  setup={setup}
                  picked={picked}
                  changed={changed.has('order')}
                  onChange={setSetup}
                />
              )}
              {archived ? (
                <SetupGroup
                  id={`${titleId}-outcomes`}
                  glyph="outcomes"
                  title="Outcomes"
                  changed={changed.has('outcomes')}
                >
                  <PresenterPart setup={setup} onChange={setSetup} />
                </SetupGroup>
              ) : picked.length && !stays ? (
                <OutcomesGroup
                  id={`${titleId}-outcomes`}
                  setup={setup}
                  picked={picked}
                  types={types}
                  planStatuses={planStatuses}
                  info={{
                    names: statusNames,
                    phases: plan.statusPhases,
                    pass: look.passStages,
                  }}
                  targetHeading={look.targetHeading}
                  closeHeading={kind.closes ? look.closeHeading : undefined}
                  changed={changed.has('outcomes')}
                  onChange={setSetup}
                />
              ) : null}
              <LimitsGroup
                id={`${titleId}-limits`}
                setup={setup}
                per={byPerson ? 'person' : 'card'}
                tallies={tallies}
                changed={changed.has('limits')}
                onChange={setSetup}
              />
            </>
          ) : null}
        </div>
        <aside
          aria-label="Queue Preview"
          id={`${titleId}-panel-queue`}
          className={`scrollbar-slim flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain bg-slate-50 px-4 py-4 sm:max-lg:hidden lg:border-l lg:border-slate-200 lg:px-5 lg:py-5 dark:bg-slate-950/40 lg:dark:border-slate-800 ${
            tab === 'queue' ? '' : 'max-sm:hidden'
          }`}
        >
          <QueuePane head={head} settings={settings} empty={empty} counted={hasTypes && ready}>
            {list}
          </QueuePane>
        </aside>
      </div>
      {hasTypes && ready ? (
        <div className="hidden px-6 pb-3 pt-1 sm:max-lg:block">
          <QueueBar
            open={barOpen}
            onToggle={() => setBarOpen((o) => !o)}
            decided={settings ? queue.decided.length : 0}
            line={barLine}
            refs={queue.toGo.slice(0, 3).map(refOf).join(', ')}
            listId={`${titleId}-bar-list`}
          >
            {empty ?? list}
          </QueueBar>
        </div>
      ) : null}
      <div className="flex shrink-0 items-center gap-2.5 border-t border-slate-200 px-6 py-3.5 dark:border-slate-800 max-sm:flex-col max-sm:items-stretch max-sm:gap-2 max-sm:px-4 max-sm:pb-4 max-sm:pt-3">
        <p
          role="status"
          data-session-preview=""
          className="mr-auto min-w-0 text-[13px] text-slate-500 dark:text-slate-400"
        >
          {line}
        </p>
        <Button variant="secondary" size="md" onClick={onClose} className="max-sm:hidden">
          Cancel
        </Button>
        <Button
          variant="primary"
          size="md"
          aria-disabled={can ? undefined : true}
          onClick={press}
          className="max-sm:h-12 max-sm:text-[15px]"
          data-session-start=""
        >
          {settings ? 'Save Changes' : startAnyway ? 'Start Anyway' : 'Start Session'}
        </Button>
      </div>
    </Dialog>
  );
}
