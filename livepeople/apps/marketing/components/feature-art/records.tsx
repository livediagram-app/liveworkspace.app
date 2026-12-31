import {
  lucideBell,
  lucideArrowRight,
  lucideCalendar,
  lucideMessagesSquare,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@/site';
import {
  Action,
  BLUE,
  CommentIcon,
  GOLD,
  GOLD_FILL,
  INK,
  LINE,
  PerformanceIcon,
  Primary,
  Quiet,
  SOFT,
  Tick,
  Verdict,
} from '@livepeople/ui/scene/kit';
import { Face } from '@livepeople/ui/scene/mood';
import { MoodPicker } from '../scene/catchup';
import { Portrait } from '@livepeople/ui/scene/Portrait';
import { ArtFrame, Slip, Small, Strong } from './frame';

const BellIcon = lucideGlyph(lucideBell, 16);
const ArrowIcon = lucideGlyph(lucideArrowRight, 16);
const MeetingIcon = lucideGlyph(lucideCalendar, 16);
const CatchupIcon = lucideGlyph(lucideMessagesSquare, 16);

const TEAL = 'bg-[#ccfbf1] text-[#0f766e] dark:bg-[#134e4a] dark:text-[#5eead4]';
const GREY = 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200';

const KINDS = [
  { name: 'Catchup', tone: GOLD, Icon: CatchupIcon },
  { name: 'Performance', tone: BLUE, Icon: PerformanceIcon },
  { name: 'Meeting', tone: TEAL, Icon: MeetingIcon },
  { name: 'Comment', tone: GREY, Icon: CommentIcon },
] as const;

export function KindsArt() {
  return (
    <ArtFrame>
      <div className="grid grid-cols-2 gap-2">
        {KINDS.map(({ name, tone, Icon }) => (
          <Slip key={name} className="flex items-center gap-1.5 !p-1.5">
            <span className={`flex size-7 shrink-0 items-center justify-center rounded-md ${tone}`}>
              <Icon />
            </span>
            <span className={`truncate text-xs font-medium ${INK}`}>{name}</span>
          </Slip>
        ))}
      </div>
    </ArtFrame>
  );
}

export function ReminderArt() {
  return (
    <ArtFrame>
      <div className="space-y-2">
        <Slip className="flex items-center gap-3">
          <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg ${GOLD}`}>
            <BellIcon />
          </span>
          <div className="min-w-0 flex-1">
            <Strong>Ask how the intro went</Strong>
            <Small>In the next catchup</Small>
          </div>
          <Tick />
        </Slip>
        <div className="flex justify-end">
          <Quiet>Move to the One After</Quiet>
        </div>
      </div>
    </ArtFrame>
  );
}

export function AddPersonArt() {
  return (
    <ArtFrame>
      <div className="space-y-2">
        <div
          className={`rounded-lg border-2 border-[#f5c518] bg-white px-3 py-2 text-[13px] dark:bg-slate-900 ${INK}`}
        >
          Owen
        </div>
        <Slip className="flex items-center gap-3">
          <Portrait who="owen" className="size-9 rounded-lg" />
          <div>
            <Strong>Owen Price</Strong>
            <Small>From Storefront. Copies the name only.</Small>
          </div>
        </Slip>
      </div>
    </ArtFrame>
  );
}

const COLOURS = [
  '#f5c518',
  '#15803d',
  '#0e7490',
  '#c2410c',
  '#475569',
  '#0284c7',
  '#1e3a8a',
  '#9a5b2e',
];

export function StyleArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-3">
        <div className="grid grid-cols-8 gap-1.5">
          {COLOURS.map((c, i) => (
            <span
              key={c}
              className={`aspect-square rounded-full ${i === 0 ? 'ring-2 ring-[#7d5a00] ring-offset-2 dark:ring-[#fcd34d] dark:ring-offset-slate-900' : ''}`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
        <div className="grid grid-cols-4 gap-2">
          {[
            '[background-image:radial-gradient(#94a3b8_1px,transparent_1px)] [background-size:7px_7px]',
            '[background-image:linear-gradient(#cbd5e1_1px,transparent_1px),linear-gradient(90deg,#cbd5e1_1px,transparent_1px)] [background-size:8px_8px] dark:[background-image:linear-gradient(#475569_1px,transparent_1px),linear-gradient(90deg,#475569_1px,transparent_1px)]',
            '[background-image:linear-gradient(#cbd5e1_1px,transparent_1px)] [background-size:8px_8px] dark:[background-image:linear-gradient(#475569_1px,transparent_1px)]',
            '',
          ].map((backdrop, i) => (
            <span key={i} className={`h-10 rounded-md border ${LINE} ${backdrop}`} />
          ))}
        </div>
      </Slip>
    </ArtFrame>
  );
}

export function PickerArt() {
  return (
    <ArtFrame>
      <Slip className="!p-2">
        <MoodPicker picked="good" />
      </Slip>
    </ArtFrame>
  );
}

export function LastTimeArt() {
  return (
    <ArtFrame>
      <div className="grid grid-cols-2 gap-2">
        <Slip className="space-y-1.5 opacity-80">
          <Small>Last time</Small>
          <Face mood="okay" size={22} />
          <p className={`text-xs ${SOFT}`}>Tired after launch. Asked for cover.</p>
        </Slip>
        <Slip className="space-y-1.5 ring-2 ring-[#f5c518]">
          <Small>Today</Small>
          <Face mood="good" size={22} />
          <span className="block h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700" />
          <span className="block h-2 w-2/3 rounded-full bg-slate-200 dark:bg-slate-700" />
        </Slip>
      </div>
    </ArtFrame>
  );
}

export function ActionsArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-3">
        <Action who="TM" due="Due 8 Jan">
          Introduce Priya to design
        </Action>
        <Action who="PN" done>
          Write the rollout note
        </Action>
      </Slip>
    </ArtFrame>
  );
}

export function DraftArt() {
  return (
    <ArtFrame>
      <Slip className="space-y-3">
        <span className="block h-2 w-full rounded-full bg-slate-200 dark:bg-slate-700" />
        <span className="block h-2 w-3/4 rounded-full bg-slate-200 dark:bg-slate-700" />
        <div className="flex justify-end gap-2">
          <Quiet>Save Draft</Quiet>
          <Primary>Finish</Primary>
        </div>
      </Slip>
    </ArtFrame>
  );
}

export function RhythmArt() {
  return (
    <ArtFrame>
      <div className="space-y-2">
        <div
          className={`flex rounded-lg border bg-white p-1 text-xs font-medium dark:bg-slate-900 ${LINE}`}
        >
          {['Weekly', 'Fortnightly', 'Monthly'].map((r) => (
            <span
              key={r}
              className={`flex-1 rounded-md py-1.5 text-center ${r === 'Fortnightly' ? GOLD_FILL : SOFT}`}
            >
              {r}
            </span>
          ))}
        </div>
        <Slip className="flex items-center gap-3">
          <Portrait who="priya" className="size-9 rounded-lg" />
          <div>
            <Strong>Time for a catchup</Strong>
            <Small>Priya Nair</Small>
          </div>
        </Slip>
      </div>
    </ArtFrame>
  );
}

export function VerdictsArt() {
  return (
    <ArtFrame>
      <div className="space-y-2">
        {[
          { what: 'Led the migration', good: true },
          { what: 'Release notes late', good: false },
        ].map((e) => (
          <Slip key={e.what} className="flex items-center justify-between gap-2">
            <Strong>{e.what}</Strong>
            <Verdict good={e.good} />
          </Slip>
        ))}
      </div>
    </ArtFrame>
  );
}

export function FromCatchupArt() {
  return (
    <ArtFrame>
      <div className="flex items-center gap-2">
        <Slip className="flex-1 space-y-2">
          <Face mood="good" size={22} />
          <Small>Catchup, 11 Dec</Small>
        </Slip>
        <ArrowIcon className={SOFT} />
        <Slip className="flex-1 space-y-2">
          <span className={`flex size-6 items-center justify-center rounded-md ${BLUE}`}>
            <PerformanceIcon size={13} />
          </span>
          <Small>Entry, 11 Dec</Small>
        </Slip>
      </div>
    </ArtFrame>
  );
}

export function BlueArt() {
  return (
    <ArtFrame>
      <div className="flex items-center justify-center gap-3">
        <span className={`flex size-14 items-center justify-center rounded-2xl ${GOLD}`}>
          <CatchupIcon size={24} />
        </span>
        <span className={`flex size-14 items-center justify-center rounded-2xl ${BLUE}`}>
          <PerformanceIcon size={24} />
        </span>
      </div>
    </ArtFrame>
  );
}
