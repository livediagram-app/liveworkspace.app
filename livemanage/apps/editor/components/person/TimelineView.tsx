'use client';
import { GlyphDisc } from '@liveworkspace/ui';

// The main view. Four layouts from the same cards: nothing is stretched, a wider screen gains columns.
import { EmptyState, useNearViewport } from '@liveworkspace/ui';
import { useEffect, useEffectEvent, useRef, useState, type CSSProperties } from 'react';
import { monthAndYear, monthName } from '@/lib/person/dates';
import { byMonth, recordsWords } from '@/lib/person/reading';
import { Banner } from './Banner';
import { tintClass } from './bits';
import { Composer, ComposerBar } from './Composer';
import { firstName, usePersonPage } from './context';
import { FileEmbed } from './FileEmbed';
import * as Icon from './icons';
import { NextCatchup } from './NextCatchup';
import { discIcon, discTint } from './kinds';
import { RecordCard } from './RecordCard';
import {
  ActionsCard,
  ActionsLine,
  FilesCard,
  LastSix,
  PerformanceCard,
  ThemesCard,
} from './SideCards';
import { Sample, useSampled } from './Sample';
import { useBand } from './useBand';

const MONTHS_FIRST = 3;
const MONTHS_MORE = 6;

function MoreMonths({ onNear }: { onNear: () => void }) {
  const end = useRef<HTMLDivElement>(null);
  const near = useNearViewport(end);
  const onNearEvent = useEffectEvent(onNear);
  useEffect(() => {
    if (near) onNearEvent();
  }, [near]);
  return <div ref={end} className="h-px" />;
}

function Records({ spine }: { spine: boolean }) {
  const { person, today } = usePersonPage();
  const months = byMonth(person.records);
  const last = months.at(-1)?.rows.at(-1)?.id;
  const [shown, setShown] = useState(MONTHS_FIRST);
  const sampled = useSampled(months.length === 0);
  if (sampled)
    return (
      <Sample until="It goes when you add your first record.">
        <Records spine={spine} />
      </Sample>
    );
  if (months.length === 0)
    return (
      <EmptyState
        icon={<Icon.Catchup size={26} />}
        title={`Nothing About ${firstName(person.name)} Yet`}
        description="What is written about them shows here."
      />
    );
  return (
    <>
      {months.slice(0, shown).map(({ month, rows }, m) => {
        const day = `${month}-01`;
        return (
          <section
            key={month}
            aria-labelledby={`month-${month}`}
            className="flex flex-col gap-5 [contain-intrinsic-size:auto_600px] [content-visibility:auto]"
          >
            <div className="flex items-baseline gap-3 pt-1.5">
              <h2
                id={`month-${month}`}
                className="text-[22px] leading-tight font-bold tracking-tight text-ink"
              >
                {day.slice(0, 4) === today.slice(0, 4) ? monthName(day) : monthAndYear(day)}
              </h2>
              <p className="text-sm text-muted">{recordsWords(rows.length)}</p>
            </div>
            <ol className="flex flex-col gap-5">
              {rows.map((row, n) => (
                <li
                  key={row.id}
                  id={`r-${row.id}`}
                  // One after another. A month reached by scrolling starts its own fan.
                  style={
                    {
                      '--stagger-i': n + (m < MONTHS_FIRST ? m : 0),
                      '--motion-cascade-step': '25ms',
                    } as CSSProperties
                  }
                  className={`stagger-enter flex animate-fly-up-in scroll-mt-4 gap-[18px] ${spine ? 'min-h-16' : ''}`}
                >
                  {spine ? (
                    <div aria-hidden className="flex w-11 shrink-0 flex-col items-center">
                      <GlyphDisc
                        size={44}
                        className={`relative z-[1] mt-3.5 shadow-[0_0_0_5px_var(--page)] ${tintClass(discTint(row.record))}`}
                      >
                        {discIcon(row.record, 21)}
                      </GlyphDisc>
                      {/* It joins one record to the next, so the last has none. */}
                      {row.id === last ? null : (
                        <span className="-mb-8 w-0.5 flex-1 bg-own-spine" />
                      )}
                    </div>
                  ) : null}
                  <div className="min-w-0 flex-1">
                    <RecordCard row={row} />
                  </div>
                </li>
              ))}
            </ol>
          </section>
        );
      })}
      {shown < months.length ? (
        <MoreMonths key={shown} onNear={() => setShown((n) => n + MONTHS_MORE)} />
      ) : null}
    </>
  );
}

const COLUMN = 'flex min-w-0 flex-col gap-5';

export function TimelineView() {
  const band = useBand();
  const { person } = usePersonPage();
  if (band === 'phone')
    return (
      <>
        <Banner band={band} />
        <div className={`${COLUMN} flex-1 px-4 pt-4 pb-2`}>
          <NextCatchup stacked />
          <ActionsLine />
          <Records spine={false} />
          <PerformanceCard />
          <ThemesCard />
          <FilesCard />
        </div>
        <ComposerBar />
      </>
    );
  if (band === 'tablet')
    return (
      <>
        <Banner band={band} />
        <div className={`${COLUMN} px-6 pt-[22px] pb-10`}>
          <NextCatchup stacked={false} />
          <Composer />
          <div className="grid auto-cols-fr grid-flow-col items-start gap-5 empty:hidden">
            <ActionsCard />
            <PerformanceCard />
          </div>
          <Records spine />
          <div className="grid auto-cols-fr grid-flow-col items-start gap-5 empty:hidden">
            <ThemesCard />
            <FilesCard />
          </div>
        </div>
      </>
    );
  if (band === 'desktop')
    return (
      <>
        <Banner band={band} />
        <div className="flex items-start gap-6 px-6 pt-[22px] pb-10">
          <div className={`${COLUMN} flex-1`}>
            <NextCatchup stacked={false} />
            <Composer />
            <Records spine />
          </div>
          <div className={`${COLUMN} w-[352px] shrink-0 empty:hidden`}>
            <ActionsCard />
            <PerformanceCard />
            <ThemesCard />
            <FilesCard />
          </div>
        </div>
      </>
    );
  const latest = person.files.at(-1);
  return (
    <>
      <Banner band={band} />
      <div className="grid grid-cols-[440px_minmax(0,1fr)_420px_420px] items-start gap-8 px-10 pt-7 pb-12">
        <div className={COLUMN}>
          <NextCatchup stacked />
          <ActionsCard />
        </div>
        <div className={COLUMN}>
          <Composer />
          <Records spine />
        </div>
        <div className={COLUMN}>
          <PerformanceCard />
          <ThemesCard />
        </div>
        <div className={COLUMN}>
          <FilesCard />
          <LastSix />
          {latest ? <FileEmbed file={latest} height={320} /> : null}
        </div>
      </div>
    </>
  );
}
