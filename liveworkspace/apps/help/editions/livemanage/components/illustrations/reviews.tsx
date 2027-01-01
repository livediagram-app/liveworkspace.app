import { Scene } from '@liveworkspace/help-site/art/primitives';
import {
  Btn,
  Card,
  Choice,
  Field,
  GOLD,
  Lines,
  Mark,
  Pill,
  T,
  type RecordKind,
  type Tone,
} from './kit';

// The figures of a performance review: its period and what it pulls in, its evidence, the writing, the scale, and
// what completing one keeps.

export function PeriodScene() {
  const counts: [string, RecordKind | null, string][] = [
    ['Catchups', 'catchup', '9'],
    ['Performance Entries', 'performance', '2'],
    ['Meetings', 'meeting', '2'],
    ['Comments', 'comment', '2'],
    ['Actions Finished', null, '11 of 15'],
  ];
  return (
    <Scene w={420} h={168}>
      <Card x={12} y={12} w={192} h={144} r={12}>
        <T x={26} y={28} size={9.8} bold>
          Period
        </T>
        <Field x={26} y={46} w={78} name="From" value="1 Jul 2026" />
        <Field x={112} y={46} w={78} name="To" value="31 Dec 2026" />
        {['Quarter', 'Half Year', 'Year', 'Custom'].map((label, i) => (
          <Choice
            key={label}
            x={26 + (i % 2) * 86}
            y={88 + Math.floor(i / 2) * 28}
            w={78}
            h={22}
            label={label}
            on={i === 1}
          />
        ))}
      </Card>
      <Card x={214} y={12} w={194} h={144} r={12}>
        <T x={228} y={28} size={9.8} bold>
          Pulled In From This Period
        </T>
        {counts.map(([label, kind, n], i) => (
          <g key={label}>
            {kind ? (
              <Mark cx={236} cy={49 + i * 22} kind={kind} r={8} />
            ) : (
              <g>
                <circle cx={236} cy={49 + i * 22} r={8} className="fill-brand-100" />
                <path
                  d={`M232.4 ${49.4 + i * 22} l2.6 2.6 l4.6 -5.4`}
                  className="fill-none stroke-brand-800 dark:stroke-(--help-art-brand-200)"
                  strokeWidth={1.3}
                  strokeLinecap="round"
                />
              </g>
            )}
            <T x={251} y={49.4 + i * 22} size={8.6}>
              {label}
            </T>
            <T x={394} y={49.4 + i * 22} size={8.6} bold anchor="end">
              {n}
            </T>
          </g>
        ))}
      </Card>
    </Scene>
  );
}

const STAR =
  'M0 -6 L1.8 -2 L6 -1.6 L2.8 1.2 L3.8 5.4 L0 3.2 L-3.8 5.4 L-2.8 1.2 L-6 -1.6 L-1.8 -2 Z';

export function EvidenceScene() {
  const rows: [string, string, RecordKind, boolean, string?, Tone?][] = [
    ['Led the Checkout Migration', '11 December', 'performance', true, 'Good', 'green'],
    ['Mentored Ella Through On-Call', '24 November', 'comment', true],
    ['Catchup, Tough', '19 November', 'catchup', false],
    ['Shared the Search Plan Late', '20 July', 'performance', true, 'Bad', 'red'],
  ];
  return (
    <Scene w={420} h={180}>
      <Card x={70} y={10} w={280} h={160} r={12}>
        <T x={86} y={28} size={10.5} bold>
          Evidence
        </T>
        <Pill x={288} y={28} label="3 Pinned" />
        {rows.map(([title, when, kind, pinned, word, tone], i) => (
          <g key={title}>
            <path d={`M86 ${42 + i * 31} H334`} className="stroke-slate-200" strokeWidth={0.75} />
            <Mark cx={95} cy={58 + i * 31} kind={kind} />
            <T x={112} y={54 + i * 31} size={8.8} bold>
              {title}
            </T>
            <T x={112} y={65 + i * 31} size={7.4} tone="muted">
              {when}
            </T>
            {word ? <Pill x={272} y={58 + i * 31} label={word} tone={tone} /> : null}
            <path
              d={STAR}
              transform={`translate(324 ${58 + i * 31})`}
              className={pinned ? 'fill-brand-700 stroke-brand-700' : 'fill-none stroke-slate-500'}
              strokeWidth={1}
            />
          </g>
        ))}
      </Card>
    </Scene>
  );
}

const SCALE = ['Well Below', 'Below', 'On Track', 'Strong', 'Outstanding'];

function Scale({
  x,
  y,
  labels,
  on,
  w,
}: {
  x: number;
  y: number;
  labels: readonly string[];
  on: number;
  w: number;
}) {
  const each = (w - (labels.length - 1) * 5) / labels.length;
  return (
    <>
      {labels.map((label, i) => {
        const at = x + i * (each + 5);
        return (
          <g key={label}>
            <rect
              x={at}
              y={y}
              width={each}
              height={34}
              rx={7}
              className={
                i === on ? 'fill-brand-100 stroke-brand-700' : 'fill-white stroke-slate-200'
              }
              strokeWidth={i === on ? 1.2 : 0.75}
            />
            <T x={at + each / 2} y={y + 12} size={10} bold anchor="middle">
              {i + 1}
            </T>
            <T x={at + each / 2} y={y + 25} size={7.4} bold anchor="middle" tone="body">
              {label}
            </T>
          </g>
        );
      })}
    </>
  );
}

export function ReviewScene() {
  return (
    <Scene w={420} h={252}>
      <Card x={22} y={10} w={376} h={232} r={12}>
        <T x={38} y={30} size={12} bold>
          Half-Year Review
        </T>
        <Pill x={146} y={30} label="Draft" />
        <Btn x={234} y={20} w={52} label="Export" />
        <Btn x={292} y={20} w={92} label="Complete Review" gold />
        <T x={38} y={56} size={8.6} bold>
          Your Rating
        </T>
        <T x={384} y={56} size={8.4} bold anchor="end" tone="accent">
          Customise Scale
        </T>
        <Scale x={38} y={64} w={346} labels={SCALE} on={3} />
        {['Strengths', 'Areas to Improve', 'Goals for Next Period'].map((name, i) => (
          <g key={name}>
            <T x={38} y={112 + i * 43} size={8.6} bold>
              {name}
            </T>
            <rect
              x={38}
              y={119 + i * 43}
              width={346}
              height={25}
              rx={6}
              className="fill-white stroke-slate-200"
              strokeWidth={0.75}
            />
            <Lines x={48} y={126 + i * 43} widths={[[318, 200], [300, 60], [250]][i]!} />
          </g>
        ))}
      </Card>
    </Scene>
  );
}

export function ScaleScene() {
  return (
    <Scene w={420} h={150}>
      <Card x={14} y={10} w={392} h={60} r={10}>
        <Scale x={24} y={23} w={372} labels={SCALE} on={3} />
      </Card>
      <Card x={14} y={80} w={392} h={60} r={10} gold>
        <Scale x={24} y={93} w={330} labels={['Learning', 'Doing', 'Leading', 'Teaching']} on={2} />
        <Pill x={364} y={110} label="Pro" size={8.4} />
      </Card>
    </Scene>
  );
}

export function CompleteScene() {
  const stages = [
    ['Draft', 'Writing it'],
    ['In Progress', 'Open again'],
    ['Completed', 'Kept as it was'],
  ];
  return (
    <Scene w={420} h={124}>
      {stages.map(([name, line], i) => (
        <g key={name}>
          <Card x={14 + i * 137} y={30} w={118} h={58} r={10} gold={i === 2}>
            <T x={73 + i * 137} y={52} size={10.5} bold anchor="middle">
              {name}
            </T>
            <T x={73 + i * 137} y={68} size={8} anchor="middle" tone="muted">
              {line}
            </T>
          </Card>
        </g>
      ))}
      <g
        className="fill-none stroke-brand-700"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M73 28 V14 H347 V26 M342 21 L347 26 L352 21" />
        <path d="M335 90 V104 H210 V92 M205 97 L210 92 L215 97" />
        <path d="M272 52 H285 M280 47 L285 52 L280 57" />
      </g>
      <T x={210} y={22} size={7.8} bold anchor="middle">
        Complete
      </T>
      <T x={272} y={114} size={7.8} bold anchor="middle">
        Reopen
      </T>
      <circle cx={384} cy={40} r={5.5} style={{ fill: GOLD }} />
    </Scene>
  );
}
