import type { ReactNode } from 'react';
import { Banner } from './banner';
import {
  Action,
  AppWindow,
  BLUE,
  CARD,
  GOLD,
  INK,
  Label,
  PerformanceIcon,
  Primary,
  Scene,
  SOFT,
  Theme,
  Verdict,
} from './kit';
import { Face, MOOD_TINT, type Mood } from './mood';

export function CatchupCard({
  mood,
  day,
  length,
  title,
  body,
  children,
}: {
  mood: Mood;
  day: string;
  length: string;
  title: string;
  body: string;
  children?: ReactNode;
}) {
  return (
    <div className={`overflow-hidden ${CARD}`}>
      <div className={`flex items-center gap-3 px-4 py-2.5 ${MOOD_TINT[mood]}`}>
        <Face mood={mood} size={28} />
        <div className="text-[13px] leading-tight">
          <p className="font-semibold">{day}</p>
          <p className="text-xs">Catchup, {length}</p>
        </div>
      </div>
      <div className="space-y-2 p-4">
        <p className={`text-sm font-semibold ${INK}`}>{title}</p>
        <p className={`text-[13px] leading-relaxed ${SOFT}`}>{body}</p>
        {children}
      </div>
    </div>
  );
}

export function PerformanceCard({
  good,
  title,
  day,
  body,
}: {
  good: boolean;
  title: string;
  day: string;
  body: string;
}) {
  return (
    <div className={`p-4 ${CARD}`}>
      <div className="flex items-center gap-3">
        <span className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${BLUE}`}>
          <PerformanceIcon />
        </span>
        <div className="min-w-0 flex-1 text-[13px] leading-tight">
          <p className={`text-sm font-semibold ${INK}`}>{title}</p>
          <p className={`mt-0.5 text-xs ${SOFT}`}>{day}</p>
        </div>
        <Verdict good={good} />
      </div>
      <p className={`mt-3 text-[13px] leading-relaxed ${SOFT}`}>{body}</p>
    </div>
  );
}

function DateTile({ month, day }: { month: string; day: string }) {
  return (
    <span
      className={`flex size-12 shrink-0 flex-col items-center justify-center rounded-xl leading-none ${GOLD}`}
    >
      <span className="text-[10px] font-semibold">{month}</span>
      <span className="mt-0.5 text-lg font-bold">{day}</span>
    </span>
  );
}

/** What to bring to the next catchup: the Timeline opens with it. */
export function NextCatchup({ start = false }: { start?: boolean }) {
  return (
    <div className="space-y-3 rounded-xl border border-[#f5c518] bg-white p-4 dark:border-[#8f6800] dark:bg-slate-900">
      <div className="flex items-center gap-3">
        <DateTile month="Dec" day="31" />
        <div className="min-w-0 flex-1 text-[13px]">
          <p className={`text-sm font-semibold ${INK}`}>Catchup Today at 10:30</p>
          <p className={SOFT}>45 minutes. Here is what to bring.</p>
        </div>
        {start ? (
          <span className="hidden @md:block">
            <Primary>Start Catchup</Primary>
          </span>
        ) : null}
      </div>
      <div className="grid gap-3 @xl:grid-cols-2">
        <div className="space-y-2">
          <Label>Reminders</Label>
          <p className={`text-[13px] ${INK}`}>Ask how the design intro went</p>
          <p className={`text-[13px] ${INK}`}>Say thanks for the holiday cover</p>
        </div>
        <div className="space-y-2">
          <Label>Still Open</Label>
          <Action who="TM" due="Due 22 Dec, overdue" late>
            Move search clean-up to Owen
          </Action>
        </div>
      </div>
    </div>
  );
}

const Month = ({ children, count }: { children: string; count: string }) => (
  <p className={`flex items-baseline gap-2 pt-1 text-base font-bold ${INK}`}>
    {children} <span className={`text-xs font-normal ${SOFT}`}>{count}</span>
  </p>
);

function Records() {
  return (
    <div className="space-y-3">
      <Month count="4 records">December</Month>
      <CatchupCard
        mood="good"
        day="Thursday 17 December"
        length="40 minutes"
        title="Settled into leading the migration, and enjoying it."
        body="Wants more time with the design team before phase two, and asked what the path to Staff looks like."
      >
        <div className="flex flex-wrap gap-1.5">
          <Theme>Staff Path</Theme>
          <Theme>Migration</Theme>
        </div>
      </CatchupCard>
      <PerformanceCard
        good
        title="Led the Checkout Migration"
        day="Friday 11 December"
        body="Moved every market across with no incidents a customer saw, and kept support up to date each day."
      />
    </div>
  );
}

function Side() {
  return (
    <div className="space-y-3">
      <div className={`space-y-3 p-4 ${CARD}`}>
        <p className={`text-sm font-semibold ${INK}`}>3 Open Actions</p>
        <Action who="TM" due="Due 8 Jan">
          Introduce Priya to the design leads
        </Action>
        <Action who="PN" due="Due 12 Jan">
          Draft the phase two plan
        </Action>
        <Action who="TM" due="Due 15 Jan">
          Share the Staff Engineer expectations
        </Action>
      </div>
      <div className={`space-y-2.5 p-4 ${CARD}`}>
        <p className={`text-sm font-semibold ${INK}`}>What Keeps Coming Up</p>
        <div className="flex flex-wrap gap-1.5">
          <Theme>Migration</Theme>
          <Theme>Staff Path</Theme>
          <Theme>On-Call</Theme>
        </div>
      </div>
    </div>
  );
}

export function TimelineScene() {
  return (
    <Scene label="Priya’s timeline: her year as a line, what to bring to today’s catchup, then a catchup and a performance entry from December">
      <AppWindow tab="Timeline">
        <div className="space-y-3 p-3 @lg:p-4">
          <Banner />
          <NextCatchup />
          <Records />
        </div>
      </AppWindow>
    </Scene>
  );
}

/** The hero's window: the whole Timeline on a wide screen, one column on a phone. Its foot is cut by the band. */
export function HeroTimeline() {
  return (
    <Scene label="Priya Nair’s file in livepeople: her year as a line across the top, today’s catchup with its reminders and open actions, and December’s records below">
      <AppWindow tab="Timeline">
        <div className="space-y-4 p-3 @2xl:p-5">
          <Banner tall />
          <div className="grid gap-4 @4xl:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="space-y-4">
              <NextCatchup start />
              <Records />
            </div>
            <div className="hidden @4xl:block">
              <Side />
            </div>
          </div>
        </div>
      </AppWindow>
    </Scene>
  );
}
