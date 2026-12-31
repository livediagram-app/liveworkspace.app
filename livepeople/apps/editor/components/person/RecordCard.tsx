'use client';

// One record on the Timeline. Pressing its heading opens it.
import type { RecordDTO } from '@livepeople/api-schema';
import type { Catchup, Meeting, Performance } from '@livepeople/people';
import type { ReactNode } from 'react';
import { fullDay, howLong, longDay } from '@/lib/person/dates';
import { ActionRows } from './ActionRows';
import {
  Card,
  Face,
  FEELINGS,
  GlyphButton,
  IconBox,
  Pill,
  Quiet,
  tintClass,
  type Tint,
} from './bits';
import { KINDS } from './Composer';
import { useCan, usePersonPage, type Over } from './context';
import * as Icon from './icons';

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

const over = (row: RecordDTO): Over =>
  row.record.kind === 'catchup'
    ? { kind: 'catchup', id: row.id }
    : { kind: 'record', record: row.record.kind, id: row.id };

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
        onClick={() => open(over(row))}
        className="cursor-pointer rounded text-left wrap-anywhere hover:underline focus-visible:outline-2 focus-visible:outline-own-ink"
      >
        {children}
      </button>
    </h3>
  );
}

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
          {record.actions.length > 0 ? (
            <div className="rounded-[14px] bg-inner p-4">
              <ActionRows
                from={false}
                rows={record.actions.map((action) => ({
                  recordId: row.id,
                  from: record.date,
                  action,
                }))}
              />
            </div>
          ) : null}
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

/** Meetings and comments sit straight on the page: they are the quiet ones. */
function PlainRecord({ row, title, text }: { row: RecordDTO; title: string | null; text: string }) {
  const { open } = usePersonPage();
  const can = useCan();
  const { kind, date } = row.record;
  const mayEdit = can(kind === 'comment' ? 'edit-comment' : 'edit', { mine: row.mine });
  return (
    <div className="flex items-start gap-3 py-1 max-sm:rounded-[18px] max-sm:border max-sm:border-edge max-sm:bg-card max-sm:p-4 max-sm:shadow-card">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2.5">
          {title ? <Heading row={row}>{title}</Heading> : null}
          <p className="text-sm text-muted">
            {title ? longDay(date) : `Comment, ${longDay(date)}`}
          </p>
        </div>
        {text ? (
          <Quiet className="mt-0.5 text-[15px] wrap-anywhere whitespace-pre-line">{text}</Quiet>
        ) : null}
        <div className="mt-2 empty:hidden">
          <AddedBy row={row} />
        </div>
      </div>
      {mayEdit && !title ? (
        <GlyphButton label="Edit Comment" onClick={() => open(over(row))}>
          <Icon.Edit />
        </GlyphButton>
      ) : null}
    </div>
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
      return <PlainRecord row={row} title={(record satisfies Meeting).title} text={record.text} />;
    case 'comment':
      return <PlainRecord row={row} title={null} text={record.text} />;
  }
}
