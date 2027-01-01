'use client';

// One record on the Timeline. Pressing its heading opens it.
import type { RecordDTO } from '@livepeople/api-schema';
import { actionsIn, type Action, type Catchup, type Performance } from '@livepeople/people';
import type { ReactNode } from 'react';
import { fullDay, howLong } from '@/lib/person/dates';
import { dueWords } from '@/lib/person/reading';
import { track } from '@/lib/telemetry';
import { ActionRows, useWhose } from './ActionRows';
import {
  Card,
  Face,
  FEELINGS,
  GlyphButton,
  IconBox,
  Pill,
  Quiet,
  TickBox,
  tintClass,
  Whose,
  type Tint,
} from './bits';
import { KINDS } from './Composer';
import { recordOver, useCan, usePersonPage } from './context';
import * as Icon from './icons';
import { JourneySummary } from './JourneySummary';
import { useDeleteRecord } from './useDeleteRecord';

type Of<R> = { row: RecordDTO; record: R };

/** Good performance is green and bad orange, wherever a record's disc is drawn. */
export const discTint = (record: RecordDTO['record']): Tint =>
  record.kind === 'performance' ? (record.good ? 'good' : 'bad') : KINDS[record.kind].tint;

export const discIcon = (record: RecordDTO['record'], size: number): ReactNode =>
  record.kind === 'performance' && !record.good ? (
    <Icon.Flag size={size} />
  ) : (
    KINDS[record.kind].icon(size)
  );

const Themes = ({ themes }: { themes: readonly string[] }) =>
  themes.map((theme) => (
    <Pill key={theme} icon={<Icon.Tag />}>
      {theme}
    </Pill>
  ));

/** Said only when it wasn't the reader: another person, or an assistant. */
function AddedBy({ row }: { row: RecordDTO }) {
  const { as } = usePersonPage();
  const { agent, name } = row.addedBy;
  if (agent) return <Pill icon={<Icon.Link size={14} />}>{`Added by ${agent}`}</Pill>;
  return row.mine || !name || name === as.who.name ? null : <Pill>{`Added by ${name}`}</Pill>;
}

function Heading({
  row,
  children,
  large,
}: {
  row: RecordDTO;
  children: ReactNode;
  large?: boolean;
}) {
  const { open } = usePersonPage();
  return (
    <h3 className={`font-bold tracking-tight text-ink ${large ? 'text-[17px]' : 'text-base'}`}>
      <button
        type="button"
        onClick={() => open(recordOver(row.id, row.record))}
        className="cursor-pointer rounded text-left wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-own-ink"
      >
        {children}
      </button>
    </h3>
  );
}

/** The actions a record came to, in the record itself. */
const Agreed = ({ row, actions }: { row: RecordDTO; actions: readonly Action[] }) =>
  actions.length > 0 ? (
    <div className="rounded-[14px] bg-inner p-4">
      <ActionRows
        from={false}
        rows={actions.map((action) => ({ recordId: row.id, from: row.record.date, action }))}
      />
    </div>
  ) : null;

function CatchupCard({ row, record }: Of<Catchup>) {
  const feeling = record.sentiment && FEELINGS[record.sentiment];
  const parts = record.parts.filter((p) => p.heading || p.text);
  const said = [
    'Catchup',
    record.minutes ? howLong(record.minutes) : null,
    record.draft ? 'draft' : null,
  ].filter(Boolean);
  const pills = record.themes.length > 0 || !row.mine || !!row.addedBy.agent;
  const body = record.headline || parts.length > 0 || pills || record.actions.length > 0;
  return (
    <Card className="overflow-hidden !p-0">
      <header
        className={`flex items-center gap-3.5 px-5 py-3.5 max-sm:px-4 ${feeling ? tintClass(feeling.tint) : 'bg-inner text-muted'}`}
      >
        {record.sentiment ? (
          <Face sentiment={record.sentiment} size={42} labelled />
        ) : (
          <Icon.Catchup size={28} />
        )}
        <div className="min-w-0 flex-1">
          <Heading row={row} large>
            {fullDay(record.date)}
          </Heading>
          <p className="text-sm text-body">{said.join(', ')}</p>
        </div>
        {feeling ? (
          <p className="text-sm font-semibold max-sm:sr-only">{`Feeling ${feeling.word.toLowerCase()}`}</p>
        ) : null}
      </header>
      {body ? (
        <div className="flex flex-col gap-[18px] p-5 max-sm:p-4">
          {record.headline || parts.length > 0 ? (
            <div className="flex flex-col gap-2.5">
              {record.headline ? (
                <p className="text-[17px] leading-snug font-semibold tracking-tight wrap-anywhere text-ink">
                  {record.headline}
                </p>
              ) : null}
              {parts.map((part) => (
                <div key={part.id}>
                  {part.heading ? (
                    <h4 className="text-[15px] font-semibold wrap-anywhere text-ink">
                      {part.heading}
                    </h4>
                  ) : null}
                  <Quiet className="line-clamp-6 text-[15px] wrap-anywhere whitespace-pre-line">
                    {part.text}
                  </Quiet>
                </div>
              ))}
            </div>
          ) : null}
          {pills ? (
            <div className="flex flex-wrap gap-2">
              <Themes themes={record.themes} />
              <AddedBy row={row} />
            </div>
          ) : null}
          <Agreed row={row} actions={record.actions} />
        </div>
      ) : null}
    </Card>
  );
}

function PerformanceCard({ row, record }: Of<Performance>) {
  return (
    <Card className="flex flex-col gap-3.5 !p-5 max-sm:!p-4">
      <div className="flex flex-wrap items-start gap-3">
        <span className="sm:hidden">
          <IconBox tint={discTint(record)} size={42}>
            {discIcon(record, 20)}
          </IconBox>
        </span>
        <div className="min-w-0 flex-1">
          <Heading row={row} large>
            {record.title}
          </Heading>
          <p className="text-sm text-muted">{fullDay(record.date)}</p>
        </div>
        <Pill
          tint={record.good ? 'good' : 'bad'}
          icon={record.good ? <Icon.Check size={14} /> : <Icon.Flag size={14} />}
        >
          {record.good ? 'Good Performance' : 'Bad Performance'}
        </Pill>
      </div>
      {record.text ? (
        <Quiet className="text-[15px] wrap-anywhere whitespace-pre-line">{record.text}</Quiet>
      ) : null}
      {record.themes.length > 0 || !row.mine || row.addedBy.agent ? (
        <div className="flex flex-wrap gap-2 empty:hidden">
          <Themes themes={record.themes} />
          <AddedBy row={row} />
        </div>
      ) : null}
    </Card>
  );
}

/** When an action of its own is due and who it is for, with its tick. */
function ActionFacts({ row, action }: { row: RecordDTO; action: Action }) {
  const { today, change, as } = usePersonPage();
  const can = useCan();
  const whose = useWhose();
  const done = action.doneOn !== null;
  const said = dueWords(action.due, row.record.date, today, action.doneOn);
  return (
    <div className="flex items-center gap-3">
      <TickBox
        done={done}
        label={`${done ? 'Reopen' : 'Finish'} ${action.text}`}
        disabled={!can('tick-action', { mine: action.assignee === as.who.id })}
        onClick={() => {
          track('Action', 'Changed', done ? 'Reopened' : 'Finished');
          void change('PUT', `records/${row.id}/actions/${action.id}`, {
            doneOn: done ? null : today,
          });
        }}
      />
      <p className={`flex-1 text-sm ${said.late ? 'font-semibold text-bad-ink' : 'text-body'}`}>
        {said.due}
      </p>
      <Whose {...whose(action.assignee)} />
    </div>
  );
}

/** A meeting or a comment, headed in its kind's colour as a catchup is in its feeling's. */
function NoteCard({
  row,
  title,
  text,
  children,
}: {
  row: RecordDTO;
  title: string | null;
  text: string;
  children?: ReactNode;
}) {
  const { open } = usePersonPage();
  const can = useCan();
  const { kind, date } = row.record;
  const { word, tint } = KINDS[kind];
  const remove = useDeleteRecord();
  const mayEdit = can(kind === 'comment' ? 'edit-comment' : 'edit', { mine: row.mine });
  // A journey's are its steps, on its own tab. An action's card is the action.
  const actions = kind === 'journey' || kind === 'action' ? [] : actionsIn(row.record);
  return (
    <Card className="overflow-hidden !p-0">
      <header className={`flex items-center gap-3.5 px-5 py-3.5 max-sm:px-4 ${tintClass(tint)}`}>
        {discIcon(row.record, 28)}
        <div className="min-w-0 flex-1">
          <Heading row={row} large>
            {title ?? fullDay(date)}
          </Heading>
          <p className="text-sm text-body">{title ? `${word}, ${fullDay(date)}` : word}</p>
        </div>
        {mayEdit && !title ? (
          <div className="flex shrink-0">
            <GlyphButton label="Edit Comment" onClick={() => open(recordOver(row.id, row.record))}>
              <Icon.Edit />
            </GlyphButton>
            <GlyphButton label="Delete Comment" onClick={() => remove(row)}>
              <Icon.Trash />
            </GlyphButton>
          </div>
        ) : null}
      </header>
      {text || children || actions.length > 0 || !row.mine || row.addedBy.agent ? (
        <div className="flex flex-col gap-3.5 p-5 max-sm:p-4">
          {text ? (
            <Quiet className="text-[15px] wrap-anywhere whitespace-pre-line">{text}</Quiet>
          ) : null}
          {children}
          <div className="flex flex-wrap gap-2 empty:hidden">
            <AddedBy row={row} />
          </div>
          <Agreed row={row} actions={actions} />
        </div>
      ) : null}
    </Card>
  );
}

export function RecordCard({ row }: { row: RecordDTO }) {
  const { record } = row;
  switch (record.kind) {
    case 'catchup':
      return <CatchupCard row={row} record={record} />;
    case 'performance':
      return <PerformanceCard row={row} record={record} />;
    case 'meeting':
      return <NoteCard row={row} title={record.title} text={record.text} />;
    case 'action': {
      const [action] = record.actions;
      return (
        <NoteCard row={row} title={action.text} text="">
          <ActionFacts row={row} action={action} />
        </NoteCard>
      );
    }
    case 'journey':
      return (
        <NoteCard row={row} title={record.title} text="">
          <JourneySummary journey={record} />
        </NoteCard>
      );
    case 'comment':
      return <NoteCard row={row} title={null} text={record.text} />;
  }
}
