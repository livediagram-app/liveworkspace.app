'use client';
import { Tooltip } from '@liveworkspace/ui';

import { yearOf, yearsOf } from '@livepeople/people';
import { BrandMark } from '@liveworkspace/brand';
import { useState, type ReactNode } from 'react';
import { longDay, MONTHS } from '@/lib/person/dates';
import { alongYear, moodPoints, moodY } from '@/lib/person/mood';
import { finished } from '@/lib/person/reading';
import { useConnectedItems } from '@/lib/person/useConnectedItems';
import {
  gapMiddle,
  inLanes,
  performanceMarks,
  yearCards,
  yearLine,
  type YearCard,
} from '@/lib/person/year-words';
import { SlimBanner } from './Banner';
import { Card, Face, FEELINGS, IconBox, Press, Quiet, tintClass } from './bits';
import { ComposerBar } from './Composer';
import { useCan, usePersonPage, type Over } from './context';
import * as Icon from './icons';
import { MoodRibbon } from './MoodRibbon';
import { fileHref } from './SideCards';
import { Sample, useSampled } from './Sample';
import { useBand, type Band } from './useBand';

const MOOD_HEIGHT = 230;
const LANE = 44;
/** About how wide a chart is drawn, which only decides which marks need a line of their own. */
const WIDTH: Readonly<Record<Band, number>> = { phone: 340, tablet: 720, desktop: 880, wide: 1500 };
const CHIP_MAX = 210;

const chipWidth = (words: string) => Math.min(CHIP_MAX, 48 + words.length * 7.4);
const keptIn = (x: number, half: string) => `clamp(${half}, ${x * 100}%, calc(100% - ${half}))`;

/** Vertical lines between the months, behind a row's marks. */
const Months = () => (
  <span
    aria-hidden
    className="absolute inset-0 grid grid-cols-12 [&>i]:border-l [&>i]:border-edge [&>i:first-child]:border-transparent"
  >
    {MONTHS.map((month) => (
      <i key={month} />
    ))}
  </span>
);

function Row({
  icon,
  name,
  height,
  stacked,
  children,
}: {
  icon: ReactNode;
  name: string;
  height: number;
  stacked: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`flex border-t border-edge ${stacked ? 'flex-col' : ''}`}>
      <h3
        className={`flex shrink-0 items-center gap-2.5 text-[15px] font-semibold text-ink ${stacked ? 'pt-3 text-sm' : 'w-[140px]'}`}
      >
        {icon}
        {name}
      </h3>
      <div className="relative min-w-0 flex-1" style={{ minHeight: height, height }}>
        <Months />
        {children}
      </div>
    </div>
  );
}

type Mark = { id: string; x: number; date: string; label: string };

function IconRow({
  marks,
  band,
  draw,
  ...row
}: {
  marks: readonly Mark[];
  band: Band;
  draw: (mark: Mark) => ReactNode;
  icon: ReactNode;
  name: string;
}) {
  if (marks.length === 0) return null;
  const placed = inLanes(marks, () => 32, WIDTH[band]);
  const lanes = Math.max(...placed.map((p) => p.lane)) + 1;
  return (
    <Row {...row} stacked={band === 'tablet'} height={lanes * 38 + 14}>
      {placed.map(({ mark, lane }) => (
        <span
          key={mark.id}
          className="absolute -translate-x-1/2"
          style={{ left: keptIn(mark.x, '15px'), top: 11 + lane * 38 }}
        >
          {draw(mark)}
        </span>
      ))}
    </Row>
  );
}

const MARK =
  'relative block cursor-pointer rounded-[10px] touch-target hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-own-ink';

function useYear() {
  const { person, today } = usePersonPage();
  const now = Number(today.slice(0, 4));
  const [year, setYear] = useState(now);
  const years = yearsOf(
    person.records.map((r) => r.record),
    now,
  );
  const rows = finished(person);
  const summary = yearOf(
    person.records.map((r) => r.record),
    year,
  );
  const points = moodPoints(rows, (day) => (day.startsWith(`${year}-`) ? alongYear(day) : null));
  return {
    year,
    summary,
    points,
    earlier: year > Math.min(...years) ? () => setYear(year - 1) : undefined,
    later: year < Math.max(...years) ? () => setYear(year + 1) : undefined,
  };
}
type Year = ReturnType<typeof useYear>;

function YearHead({ year, summary, earlier, later }: Year) {
  const step = (label: string, go: (() => void) | undefined, icon: ReactNode) => (
    <Press
      look="plain"
      className="!w-11 !px-0"
      aria-label={label}
      title={label}
      disabled={!go}
      onClick={go}
    >
      {icon}
    </Press>
  );
  return (
    <div className="flex items-center gap-3">
      <h2 className="text-[26px] leading-tight font-bold tracking-tight text-ink">{year}</h2>
      <p aria-live="polite" className="min-w-0 flex-1 text-[15px] text-body max-sm:sr-only">
        {yearLine(summary)}
      </p>
      <div className="ml-auto flex gap-2.5">
        {step('Earlier Year', earlier, <Icon.Back />)}
        {step('Later Year', later, <Icon.Forward />)}
      </div>
    </div>
  );
}

function Mood({
  points,
  summary,
  height,
  narrow = false,
}: Year & { height: number; narrow?: boolean }) {
  const { open } = usePersonPage();
  const latest = points.at(-1);
  // Its words go where the line is not: above a low gap, below a high one.
  const ends = points.filter((p) => p.date === summary.gap?.from || p.date === summary.gap?.to);
  const lowGap = ends.some((p) => p.level <= 1);
  return (
    <>
      <MoodRibbon points={points} height={height} on="card" />
      {points.map((p) => (
        <Tooltip key={p.id} label={`${longDay(p.date)}, ${FEELINGS[p.sentiment].word}`}>
          <button
            type="button"
            aria-label={`${longDay(p.date)}, ${FEELINGS[p.sentiment].word}`}
            onClick={() => open({ kind: 'catchup', id: p.id })}
            className={`absolute -translate-1/2 cursor-pointer rounded-full hover:z-[2] focus-visible:z-[2] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-own-ink ${p === latest ? 'z-[1] shadow-[0_0_0_3px_var(--card),0_0_0_6px_var(--own-ink)]' : 'shadow-[0_0_0_3px_var(--card)]'}`}
            style={{ left: keptIn(p.x, '18px'), top: moodY(p.level, height) }}
          >
            <Face sentiment={p.sentiment} size={28} labelled />
          </button>
        </Tooltip>
      ))}
      {summary.gap && !narrow ? (
        <span
          className={`absolute ${lowGap ? 'top-3.5' : 'bottom-3.5'} -translate-x-1/2 rounded-[9px] px-[11px] py-1.5 text-[13px] font-semibold whitespace-nowrap ${tintClass('okay')}`}
          style={{ left: keptIn(gapMiddle(summary.gap), '60px') }}
        >
          {`${summary.gap.weeks} weeks apart`}
        </span>
      ) : null}
    </>
  );
}

function Chart({ band, ...year }: Year & { band: Band }) {
  const { person, today, open, openReview, as } = usePersonPage();
  const { byId, loaded } = useConnectedItems(person.files, as.who.id !== '');
  const stacked = band === 'tablet';
  const thisMonth = year.year === Number(today.slice(0, 4)) ? Number(today.slice(5, 7)) - 1 : null;
  const marks = inLanes(
    performanceMarks(person, year.year),
    (mark) => chipWidth(mark.words),
    WIDTH[band],
  );
  const recordMarks = (kind: 'meeting' | 'comment') =>
    person.records.flatMap(({ id, record }): Mark[] =>
      record.kind === kind && record.date.startsWith(`${year.year}-`)
        ? [
            {
              id,
              x: alongYear(record.date),
              date: record.date,
              label: record.kind === 'meeting' ? record.title : 'Comment',
            },
          ]
        : [],
    );
  const files = person.files.filter((f) => f.addedOn.startsWith(`${year.year}-`));
  const opener = (over: Over, tint: 'teal' | 'slate', icon: ReactNode, mark: Mark) => (
    <Tooltip label={`${mark.label}, ${longDay(mark.date)}`}>
      <button
        type="button"
        className={MARK}
        aria-label={`${mark.label}, ${longDay(mark.date)}`}
        onClick={() => open(over)}
      >
        <IconBox tint={tint}>{icon}</IconBox>
      </button>
    </Tooltip>
  );
  return (
    <Card className="flex min-w-0 flex-1 flex-col gap-3.5 !p-6">
      <YearHead {...year} />
      <div>
        <div className="flex">
          {stacked ? null : <span className="w-[140px] shrink-0" />}
          <ol className="grid flex-1 grid-cols-12 text-center text-sm font-semibold text-body">
            {MONTHS.map((month, i) => (
              <li key={month} className={i === thisMonth ? 'text-own-ink' : ''}>
                {month}
              </li>
            ))}
          </ol>
        </div>
        <div className="mt-1.5 flex">
          {stacked ? null : (
            <div className="flex w-[140px] shrink-0 flex-col justify-center gap-1">
              <h3 className="text-lg font-bold text-ink">Mood</h3>
              <p className="text-sm text-muted">Every catchup</p>
            </div>
          )}
          <div className="relative min-w-0 flex-1" style={{ height: MOOD_HEIGHT }}>
            <Months />
            {year.summary.catchups.length === 0 ? (
              <p className="absolute inset-0 flex items-center justify-center text-[15px] text-muted">
                {`No catchups in ${year.year}`}
              </p>
            ) : (
              <Mood {...year} height={MOOD_HEIGHT} />
            )}
          </div>
        </div>
        {marks.length > 0 ? (
          <Row
            icon={<Icon.Award className="text-blue-ink" />}
            name="Performance"
            stacked={stacked}
            height={(Math.max(...marks.map((m) => m.lane)) + 1) * LANE + 12}
          >
            {marks.map(({ mark, lane }) => (
              <button
                key={mark.id}
                type="button"
                onClick={() =>
                  mark.kind === 'review'
                    ? openReview(mark.id)
                    : open({ kind: 'record', record: 'performance', id: mark.id })
                }
                className={`absolute flex h-[34px] -translate-x-1/2 cursor-pointer items-center gap-2 rounded-[10px] px-3 text-[13px] font-semibold touch-target hover:brightness-95 focus-visible:outline-2 focus-visible:outline-own-ink ${tintClass(mark.kind === 'review' ? 'own' : mark.kind)}`}
                style={{
                  left: keptIn(mark.x, `${chipWidth(mark.words) / 2}px`),
                  top: 9 + lane * LANE,
                  maxWidth: CHIP_MAX,
                }}
              >
                {mark.kind === 'review' ? (
                  <Icon.Star size={15} />
                ) : mark.kind === 'good' ? (
                  <Icon.Award size={15} />
                ) : (
                  <Icon.Flag size={15} />
                )}
                <span className="truncate">{mark.words}</span>
              </button>
            ))}
          </Row>
        ) : null}
        <IconRow
          icon={<Icon.Meeting className="text-teal-ink" />}
          name="Meetings"
          band={band}
          marks={recordMarks('meeting')}
          draw={(mark) =>
            opener(
              { kind: 'record', record: 'meeting', id: mark.id },
              'teal',
              <Icon.Meeting size={16} />,
              mark,
            )
          }
        />
        <IconRow
          icon={<Icon.Comment className="text-muted" />}
          name="Comments"
          band={band}
          marks={recordMarks('comment')}
          draw={(mark) =>
            opener(
              { kind: 'record', record: 'comment', id: mark.id },
              'slate',
              <Icon.Comment size={16} />,
              mark,
            )
          }
        />
        <IconRow
          icon={<Icon.Link className="text-own-ink" />}
          name="Files"
          band={band}
          marks={files.map((f) => ({
            id: f.id,
            x: alongYear(f.addedOn),
            date: f.addedOn,
            label:
              byId.get(f.itemId)?.title ||
              (loaded && !byId.has(f.itemId) ? 'A file you can’t open' : 'Untitled'),
          }))}
          draw={(mark) => {
            const file = files.find((f) => f.id === mark.id)!;
            return (
              <Tooltip label={`${mark.label}, ${longDay(mark.date)}`}>
                <a
                  href={fileHref(file)}
                  className={MARK}
                  aria-label={`${mark.label}, ${longDay(mark.date)}`}
                >
                  <BrandMark app={file.app} className="size-[30px]" />
                </a>
              </Tooltip>
            );
          }}
        />
      </div>
    </Card>
  );
}

const CARD_ICONS: Readonly<Record<YearCard['kind'], ReactNode>> = {
  best: <Face sentiment="good" size={38} labelled />,
  toughest: <Face sentiment="tough" size={38} labelled />,
  themes: (
    <IconBox tint="own" size={38}>
      <Icon.Tag size={18} />
    </IconBox>
  ),
};

const Said = ({ cards }: { cards: readonly YearCard[] }) =>
  cards.map((card) => (
    <Card key={card.kind} className="flex flex-col gap-3">
      <div className="flex items-center gap-3">
        {CARD_ICONS[card.kind]}
        <h2 className="text-[17px] font-bold tracking-tight text-ink">{card.title}</h2>
      </div>
      <Quiet className="text-[15px]">{card.text}</Quiet>
    </Card>
  ));

/** A phone's year: a row a month, with its headline and its faces. */
function MonthRows({ year }: { year: Year }) {
  const { person, today, open, openReview } = usePersonPage();
  const thisYear = year.year === Number(today.slice(0, 4));
  const marks = performanceMarks(person, year.year);
  const days = [...person.records.map((r) => r.record.date), ...marks.map((m) => m.date)].filter(
    (d) => d.startsWith(`${year.year}-`),
  );
  if (days.length === 0) return null;
  const first = Number(days.toSorted()[0]!.slice(5, 7));
  const last = thisYear ? Number(today.slice(5, 7)) : 12;
  const months = Array.from({ length: last - first + 1 }, (_, i) => last - i);
  return (
    <Card className="!py-1">
      <ol className="divide-y divide-edge">
        {months.map((month) => {
          const key = `${year.year}-${String(month).padStart(2, '0')}`;
          const faces = year.points.filter((p) => p.date.startsWith(key));
          const met = year.summary.catchups.some((c) => c.date.startsWith(key));
          const mark = marks.findLast((m) => m.date.startsWith(key));
          const other = person.records.find(
            ({ record }) =>
              (record.kind === 'meeting' || record.kind === 'comment') &&
              record.date.startsWith(key),
          );
          return (
            <li key={key} className="flex min-h-14 items-center gap-3 py-2">
              <h3
                className={`w-9 shrink-0 text-[15px] font-semibold ${thisYear && month === last ? 'text-own-ink' : 'text-body'}`}
              >
                {MONTHS[month - 1]}
              </h3>
              <div className="min-w-0 flex-1">
                {mark ? (
                  <button
                    type="button"
                    onClick={() =>
                      mark.kind === 'review'
                        ? openReview(mark.id)
                        : open({ kind: 'record', record: 'performance', id: mark.id })
                    }
                    className="flex w-full items-center gap-2.5 text-left text-sm font-medium text-ink"
                  >
                    <IconBox tint={mark.kind === 'review' ? 'own' : mark.kind}>
                      {mark.kind === 'review' ? (
                        <Icon.Star />
                      ) : mark.kind === 'good' ? (
                        <Icon.Award size={17} />
                      ) : (
                        <Icon.Flag />
                      )}
                    </IconBox>
                    <span className="truncate">{mark.words}</span>
                  </button>
                ) : other &&
                  (other.record.kind === 'meeting' || other.record.kind === 'comment') ? (
                  <button
                    type="button"
                    onClick={() =>
                      open({
                        kind: 'record',
                        record: other.record.kind as 'meeting' | 'comment',
                        id: other.id,
                      })
                    }
                    className="flex w-full items-center gap-2.5 text-left text-sm font-medium text-ink"
                  >
                    <IconBox tint={other.record.kind === 'meeting' ? 'teal' : 'slate'}>
                      {other.record.kind === 'meeting' ? (
                        <Icon.Meeting size={16} />
                      ) : (
                        <Icon.Comment size={16} />
                      )}
                    </IconBox>
                    <span className="truncate">
                      {other.record.kind === 'meeting' ? other.record.title : other.record.text}
                    </span>
                  </button>
                ) : met ? null : (
                  <p className="text-sm font-medium text-okay-ink">No catchups</p>
                )}
              </div>
              <div className="flex shrink-0 gap-1.5">
                {faces.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="relative rounded-full touch-target-y"
                    aria-label={`${longDay(p.date)}, ${FEELINGS[p.sentiment].word}`}
                    onClick={() => open({ kind: 'catchup', id: p.id })}
                  >
                    <Face sentiment={p.sentiment} labelled />
                  </button>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** The year itself, under the banner. */
function YearBody({ band }: { band: Band }) {
  const year = useYear();
  const cards = yearCards(year.summary, year.year);
  if (band === 'phone')
    return (
      <>
        <Card className="flex flex-col gap-3 overflow-hidden">
          <YearHead {...year} />
          {year.points.length > 0 ? (
            <div className="relative -mx-4 h-[150px]">
              <Mood {...year} height={150} narrow />
            </div>
          ) : (
            <Quiet>{`No catchups in ${year.year}.`}</Quiet>
          )}
        </Card>
        <MonthRows year={year} />
        <Said cards={cards} />
      </>
    );
  return (
    <div className={`flex gap-5 ${band === 'wide' ? 'items-start !gap-7' : 'flex-col'}`}>
      <Chart band={band} {...year} />
      <div
        className={`gap-5 empty:hidden ${band === 'desktop' ? 'grid auto-cols-fr grid-flow-col' : `flex flex-col ${band === 'wide' ? 'w-[440px] shrink-0' : ''}`}`}
      >
        <Said cards={cards} />
      </div>
    </div>
  );
}

export function YearView() {
  const band = useBand();
  const { person, today, open } = usePersonPage();
  const can = useCan();
  const sampled = useSampled(person.records.length === 0);
  const body = sampled ? (
    // Read from December, so the example fills the year.
    <Sample until="It goes when you add your first record." today={`${today.slice(0, 4)}-12-10`}>
      <YearBody band={band} />
    </Sample>
  ) : (
    <YearBody band={band} />
  );
  if (band === 'phone')
    return (
      <>
        <SlimBanner />
        <div className="flex flex-1 flex-col gap-4 p-4">{body}</div>
        <ComposerBar />
      </>
    );
  return (
    <>
      <SlimBanner>
        {can('review') && band !== 'tablet' ? (
          <Press look="banner" onClick={() => open({ kind: 'review' })}>
            <Icon.Star />
            Start a Review
          </Press>
        ) : null}
        {can('edit') ? (
          <Press look="bannerMain" onClick={() => open({ kind: 'catchup', id: null })}>
            <Icon.Catchup />
            Log Catchup
          </Press>
        ) : null}
      </SlimBanner>
      <div className={band === 'wide' ? 'px-10 pt-6 pb-10' : 'px-6 pt-[18px] pb-10'}>{body}</div>
    </>
  );
}
