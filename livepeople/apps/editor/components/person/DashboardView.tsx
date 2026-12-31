'use client';

import { bringUp } from '@livepeople/people';
import { EmptyState } from '@liveworkspace/ui';
import type { ReactNode } from 'react';
import { howLong, longDay } from '@/lib/person/dates';
import { nextCatchup, RHYTHM_WORDS } from '@/lib/person/reading';
import { SlimBanner } from './Banner';
import { Card, CardTitle, Press } from './bits';
import { ComposerBar } from './Composer';
import { firstName, useCan, usePersonPage } from './context';
import { FileEmbed } from './FileEmbed';
import * as Icon from './icons';
import { ActionsCard, LastSix, PerformanceCard, ThemesCard } from './SideCards';
import { useBand } from './useBand';

function NextCard() {
  const { person, today, open } = usePersonPage();
  const can = useCan();
  const next = nextCatchup(person, today);
  const waiting = bringUp(person.reminders, null).slice(0, 4);
  if (!next && waiting.length === 0) return null;
  const { rhythm } = person.details;
  return (
    <Card aria-label="Next catchup" className="flex flex-col gap-3.5">
      <div className="flex items-baseline justify-between gap-3">
        <CardTitle>Next Catchup</CardTitle>
        {rhythm === 'none' ? null : (
          <p className="text-[13px] text-muted">{RHYTHM_WORDS[rhythm]}</p>
        )}
      </div>
      {next ? (
        <button
          type="button"
          disabled={!can('edit')}
          onClick={() => open({ kind: 'details', plan: true })}
          className="flex items-center gap-3.5 rounded-lg text-left enabled:cursor-pointer enabled:hover:underline focus-visible:outline-2 focus-visible:outline-own-ink"
        >
          <Icon.Meeting className="shrink-0 text-own-ink" />
          <span>
            <span
              className={`block text-[15px] font-semibold ${next.date < today ? 'text-bad-ink' : 'text-ink'}`}
            >
              {next.date === today
                ? `Today, ${longDay(next.date)}`
                : next.date < today
                  ? `Overdue Since ${longDay(next.date)}`
                  : longDay(next.date)}
            </span>
            {next.time || next.minutes ? (
              <span className="block text-sm text-body">
                {[next.time, next.minutes ? howLong(next.minutes) : null]
                  .filter(Boolean)
                  .join(', ')}
              </span>
            ) : null}
          </span>
        </button>
      ) : null}
      {waiting.length > 0 ? (
        <div>
          <h3 className="text-[13px] font-semibold text-muted">Bring Up</h3>
          <ul className="mt-2 flex flex-col gap-2">
            {waiting.map((r) => (
              <li key={r.id} className="flex gap-2 text-sm leading-snug wrap-anywhere text-body">
                <span aria-hidden className="mt-[7px] size-1.5 shrink-0 rounded-full bg-own-fill" />
                {r.text}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}

export function DashboardView() {
  const band = useBand();
  const { person, open } = usePersonPage();
  const can = useCan();
  const files = person.files.toReversed();
  const buttons = (onBanner: boolean): ReactNode =>
    can('edit') ? (
      <>
        <Press
          look={onBanner ? 'banner' : 'plain'}
          className={band === 'phone' ? 'flex-1' : ''}
          onClick={() => open({ kind: 'connect' })}
        >
          <Icon.Link />
          Connect File
        </Press>
        <Press
          look={onBanner ? 'bannerMain' : 'own'}
          className={`!min-h-11 ${band === 'phone' ? 'flex-1' : ''}`}
          onClick={() => open({ kind: 'create-file' })}
        >
          <Icon.Plus />
          Create
        </Press>
      </>
    ) : null;
  const nothing =
    files.length === 0 ? (
      <div className="flex justify-center py-12">
        <EmptyState
          icon={<Icon.Link size={26} />}
          title="No Files Yet"
          description={
            can('edit')
              ? 'Connect a plan, a doc or a diagram you both work from and it shows here, live. Connecting one shares nothing.'
              : 'Files connected to this person show here.'
          }
        />
      </div>
    ) : null;
  const beside = (
    <>
      <LastSix />
      <NextCard />
      <ActionsCard />
    </>
  );
  if (band === 'wide')
    return (
      <>
        <SlimBanner>{buttons(true)}</SlimBanner>
        <div className="flex items-start gap-7 px-10 pt-6 pb-12">
          <div className="flex min-w-0 flex-1 flex-col gap-6">
            {nothing}
            <div
              className={`grid gap-6 ${files.length > 1 ? 'grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]' : ''} empty:hidden`}
            >
              {files.slice(0, 2).map((file) => (
                <FileEmbed key={file.id} file={file} height={440} />
              ))}
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(420px,1fr))] items-start gap-6">
              {files.slice(2).map((file) => (
                <FileEmbed key={file.id} file={file} height={400} />
              ))}
              <PerformanceCard />
              <ThemesCard />
            </div>
          </div>
          <div className="flex w-[440px] shrink-0 flex-col gap-6">{beside}</div>
        </div>
      </>
    );
  const phone = band === 'phone';
  return (
    <>
      <SlimBanner />
      <div className={`flex flex-1 flex-col gap-4 ${phone ? 'p-4' : 'px-6 pt-4 pb-10'}`}>
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="min-w-0 flex-1 basis-60 text-xl font-semibold tracking-tight text-ink">
            {`${firstName(person.name)} at a Glance`}
          </h2>
          <div className="flex gap-3 max-sm:w-full empty:hidden">{buttons(false)}</div>
        </div>
        <div className={band === 'desktop' ? 'flex items-start gap-5' : 'flex flex-col gap-4'}>
          <div className="grid min-w-0 flex-1 grid-cols-2 gap-4 max-[1099px]:grid-cols-1">
            {nothing ? <div className="col-span-full">{nothing}</div> : null}
            {files.map((file, i) => (
              <FileEmbed
                key={file.id}
                file={file}
                height={phone ? 300 : i === 0 ? 386 : 330}
                className={i === 0 ? 'col-span-full' : ''}
              />
            ))}
          </div>
          <div
            className={
              band === 'desktop' ? 'flex w-[340px] shrink-0 flex-col gap-4' : 'flex flex-col gap-4'
            }
          >
            {beside}
          </div>
        </div>
      </div>
      {phone ? <ComposerBar /> : null}
    </>
  );
}
