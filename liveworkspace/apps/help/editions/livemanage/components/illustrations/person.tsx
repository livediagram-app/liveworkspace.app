import { Label, Scene } from '@liveworkspace/help-site/art/primitives';
import {
  ActionRow,
  Banner,
  Btn,
  Card,
  Choice,
  Face,
  Field,
  Head,
  Lines,
  Mark,
  Pill,
  Portrait,
  T,
  type Mood,
  type RecordKind,
} from './kit';

// The figures of a person's file: the Timeline, New Person, the details, performance entries, meetings and comments,
// the Year, connected files and Style. Their file and the plans' limits are in file.tsx.

const VIEWS = ['Timeline', 'Year', 'Actions', 'Journeys', 'Performance', 'Files'];

/** The bar at the foot of a person's file, with its views. */
function ViewBar({ x = 0, y, on }: { x?: number; y: number; on: string }) {
  const wide = (view: string) => view.length * 4.6 + 10;
  return (
    <g>
      <rect x={x} y={y} width={420 - x} height={24} className="fill-slate-100" />
      {VIEWS.map((view, i) => {
        const w = wide(view);
        const at = VIEWS.slice(0, i).reduce((sum, before) => sum + wide(before) + 2, x + 8);
        return (
          <g key={view}>
            {view === on ? (
              <path
                d={`M${at} ${y + 24} V${y + 9} Q${at} ${y + 4} ${at + 5} ${y + 4} H${at + w - 5} Q${at + w} ${y + 4} ${at + w} ${y + 9} V${y + 24} Z`}
                className="fill-white"
              />
            ) : null}
            <T
              x={at + w / 2}
              y={y + 14}
              size={8.2}
              bold={view === on}
              anchor="middle"
              tone={view === on ? 'accent' : 'body'}
            >
              {view}
            </T>
          </g>
        );
      })}
    </g>
  );
}

/** One record on the rail. */
function Row({
  y,
  kind,
  title,
  when,
  mood,
}: {
  y: number;
  kind: RecordKind;
  title: string;
  when: string;
  mood?: Mood;
}) {
  return (
    <g>
      <Mark cx={26} cy={y + 14} kind={kind} />
      <Card x={44} y={y} w={250} h={28}>
        {mood ? <Face cx={60} cy={y + 14} r={7.5} mood={mood} /> : null}
        <T x={mood ? 74 : 54} y={y + 10} size={8.6} bold>
          {title}
        </T>
        <T x={mood ? 74 : 54} y={y + 20} size={7.2} tone="muted">
          {when}
        </T>
        {mood ? (
          <T x={286} y={y + 14.4} size={7.4} anchor="end" bold tone="body">
            {`Feeling ${mood.toLowerCase()}`}
          </T>
        ) : null}
      </Card>
    </g>
  );
}

export function TimelineScene() {
  return (
    <Scene w={420} h={286}>
      <Banner x={12} y={10} w={396}>
        <Btn x={328} y={40} w={70} label="Log Catchup" />
      </Banner>
      <Label x={14} y={84} size={12} weight={800} tone="strong">
        December
      </Label>
      <T x={78} y={84.6} size={8} tone="muted">
        4 records
      </T>
      <path d="M26 100 V244" className="stroke-brand-300" strokeWidth={1.4} />
      <Row
        y={96}
        kind="catchup"
        mood="Good"
        title="Thursday 17 December"
        when="Catchup, 40 minutes"
      />
      <Row
        y={132}
        kind="performance"
        title="Led the Checkout Migration"
        when="Friday 11 December, Good Performance"
      />
      <Row y={168} kind="meeting" title="Migration Go or No-Go" when="Tuesday 8 December" />
      <Row
        y={204}
        kind="catchup"
        mood="Okay"
        title="Thursday 3 December"
        when="Catchup, 30 minutes"
      />
      <Card x={306} y={96} w={102} h={136}>
        <T x={316} y={110} size={8.6} bold>
          What Keeps
        </T>
        <T x={316} y={121} size={8.6} bold>
          Coming Up
        </T>
        {(
          [
            ['Migration', 82],
            ['Staff Path', 62],
            ['On-Call', 50],
            ['Workload', 30],
          ] as const
        ).map(([theme, w], i) => (
          <g key={theme}>
            <T x={316} y={138 + i * 23} size={7.4}>
              {theme}
            </T>
            <rect
              x={316}
              y={144 + i * 23}
              width={82}
              height={4}
              rx={2}
              className="fill-slate-100"
            />
            <rect x={316} y={144 + i * 23} width={w} height={4} rx={2} className="fill-brand-500" />
          </g>
        ))}
      </Card>
      <ViewBar y={262} on="Timeline" />
    </Scene>
  );
}

export function LayoutScene() {
  return (
    <Scene w={420} h={230}>
      <rect x={0} y={0} width={104} height={230} className="fill-white" />
      <path d="M104 0 V230" className="stroke-slate-200" strokeWidth={0.75} />
      <T x={12} y={15} size={10} bold tone="accent">
        livemanage
      </T>
      <rect x={10} y={27} width={84} height={16} rx={5} className="fill-slate-100" />
      <T x={17} y={35.4} size={7.4} tone="muted">
        Search people
      </T>
      <rect x={6} y={61} width={92} height={22} rx={5} className="fill-brand-100" />
      {(
        [
          ['Storefront', 54, null],
          ['Priya', 72, 'Priya'],
          ['Owen', 96, 'Owen'],
          ['Design', 120, null],
          ['Ella', 138, 'Ella'],
        ] as const
      ).map(([words, y, who]) =>
        who ? (
          <g key={words}>
            <Portrait x={12} y={y - 8} size={16} who={who} />
            <T x={34} y={y + 0.4} size={8.2} bold={who === 'Priya'}>
              {words}
            </T>
          </g>
        ) : (
          <Head key={words} x={12} y={y}>
            {words}
          </Head>
        ),
      )}
      <T x={90} y={72} size={10} bold anchor="end">
        ···
      </T>
      <Banner x={112} y={8} w={300}>
        <Btn x={336} y={38} w={68} label="Log Catchup" />
      </Banner>
      <Card x={112} y={78} w={196} h={118} gold>
        <T x={124} y={94} size={9.5} bold>
          Catchup Today
        </T>
        <Head x={124} y={114}>
          Reminders
        </Head>
        <Lines x={124} y={124} widths={[70, 58, 64]} />
        <Head x={216} y={114}>
          Still Open
        </Head>
        <Lines x={216} y={124} widths={[72, 50]} />
        <Head x={124} y={164}>
          Last Time
        </Head>
        <Lines x={124} y={174} widths={[150, 120]} />
      </Card>
      <Card x={316} y={78} w={96} h={56}>
        <T x={326} y={92} size={8.4} bold>
          Open Actions
        </T>
        <Lines x={326} y={103} widths={[74, 62, 70]} />
      </Card>
      <Card x={316} y={140} w={96} h={56}>
        <T x={326} y={154} size={8.4} bold>
          Performance
        </T>
        <Lines x={326} y={165} widths={[74, 56, 66]} />
      </Card>
      <ViewBar x={104} y={206} on="Timeline" />
    </Scene>
  );
}

/** A journey: its phases' shares at the top, then each phase in its own box. */
export function JourneyScene() {
  const phases = [
    ['First Week', 1, ['Set up and meet the team', 'Read how we ship'], [true, true]],
    ['First Month', 0.5, ['Ship something small', 'Meet the design leads'], [true, false]],
    ['First Quarter', 0, ['Lead a piece of work'], [false]],
  ] as const;
  return (
    <Scene w={420} h={232}>
      <Card x={14} y={10} w={392} h={42}>
        <T x={26} y={24} size={9.5} bold>
          New Starter
        </T>
        <T x={394} y={24} size={7.6} anchor="end" tone="muted">
          3 of 5 steps
        </T>
        {phases.map(([name, share], i) => (
          <g key={name}>
            <rect
              x={26 + i * 125}
              y={37}
              width={118}
              height={5}
              rx={2.5}
              className="fill-slate-200"
            />
            {share ? (
              <rect
                x={26 + i * 125}
                y={37}
                width={118 * share}
                height={5}
                rx={2.5}
                className="fill-brand-400"
              />
            ) : null}
          </g>
        ))}
      </Card>
      {phases.map(([name, , steps, done], i) => {
        const y = [60, 122, 184][i]!;
        return (
          <Card key={name} x={14} y={y} w={392} h={steps.length * 16 + 24}>
            <T x={26} y={y + 12} size={8.8} bold>
              {name}
            </T>
            {steps.map((step, k) => (
              <ActionRow key={step} x={26} y={y + 28 + k * 16} w={340} text={step} done={done[k]} />
            ))}
            {name === 'First Month' ? (
              <Pill x={350} y={y + 44} label="Next" tone="gold" size={7.4} h={13} />
            ) : null}
          </Card>
        );
      })}
    </Scene>
  );
}

export function NewPersonScene() {
  return (
    <Scene w={420} h={268}>
      <Card x={66} y={10} w={288} h={248} r={12} lift>
        <Label x={82} y={30} size={13} weight={800} tone="strong">
          New Person
        </Label>
        <Field x={82} y={50} w={256} name="Name" value="Pri" />
        <Card x={82} y={80} w={256} h={64} r={7}>
          <Head x={92} y={91}>
            From Your Teams
          </Head>
          <rect x={86} y={98} width={248} height={20} rx={5} className="fill-brand-100" />
          <Portrait x={92} y={100.5} size={15} />
          <T x={114} y={108.4} size={8.4} bold>
            Priya Nair
          </T>
          <T x={326} y={108.4} size={7.4} anchor="end" tone="muted">
            Storefront
          </T>
          <T x={92} y={131} size={8.4}>
            Use “Pri” as typed
          </T>
        </Card>
        <Field
          x={82}
          y={158}
          w={256}
          name="Email, If You Want to Send Summaries"
          value="priya@example.com"
        />
        <T x={82} y={197} size={7.5} bold>
          How Often Do You Catch Up?
        </T>
        {['Weekly', 'Fortnightly', 'Monthly', 'None'].map((label, i) => (
          <Choice key={label} x={82 + i * 65} y={204} w={61} h={17} label={label} on={i === 1} />
        ))}
        <T x={82} y={241} size={7} tone="muted">
          Private to you. Adding someone never tells them.
        </T>
        <Btn x={262} y={231} w={76} label="Create Person" gold />
      </Card>
    </Scene>
  );
}

export function DetailsScene() {
  return (
    <Scene w={420} h={196}>
      <Card x={30} y={12} w={360} h={172} r={12} lift>
        <Portrait x={48} y={30} size={54} />
        <T x={75} y={98} size={7.4} tone="muted" anchor="middle">
          Drawn, never
        </T>
        <T x={75} y={108} size={7.4} tone="muted" anchor="middle">
          a photo
        </T>
        <Field x={124} y={32} w={250} name="Name" value="Priya Nair" />
        <Field x={124} y={68} w={121} name="Job Role" value="Senior Engineer" />
        <Field x={253} y={68} w={121} name="Team" value="Storefront" />
        <Field x={124} y={104} w={121} name="How You Know Them" value="Reports to you" />
        <Field x={253} y={104} w={121} name="Since" value="March 2025" />
        <Field x={124} y={140} w={250} name="Email" value="priya@example.com" />
      </Card>
    </Scene>
  );
}

export function PerformanceScene() {
  const cards = [
    {
      title: 'Led the Checkout Migration',
      when: 'Friday 11 December',
      good: true,
      theme: 'Technical Leadership',
    },
    {
      title: 'Shared the Search Plan Late',
      when: 'Monday 20 July',
      good: false,
      theme: 'Planning',
    },
  ];
  return (
    <Scene w={420} h={186}>
      <path d="M34 24 V160" className="stroke-brand-300" strokeWidth={1.4} />
      {cards.map((c, i) => (
        <g key={c.title}>
          <Mark cx={34} cy={34 + i * 82} kind="performance" r={11} />
          <Card x={58} y={14 + i * 82} w={340} h={72}>
            <T x={72} y={30 + i * 82} size={10.5} bold>
              {c.title}
            </T>
            <T x={72} y={43 + i * 82} size={7.8} tone="muted">
              {c.when}
            </T>
            <Pill
              x={c.good ? 304 : 310}
              y={31 + i * 82}
              label={c.good ? 'Good Performance' : 'Bad Performance'}
              tone={c.good ? 'green' : 'red'}
            />
            <Lines x={72} y={54 + i * 82} widths={[260]} />
            <Pill x={72} y={72 + i * 82} label={c.theme} tone="slate" />
          </Card>
        </g>
      ))}
    </Scene>
  );
}

export function MeetingAndCommentScene() {
  return (
    <Scene w={420} h={168}>
      <Card x={12} y={12} w={396} h={34}>
        <T x={26} y={29.4} size={9} tone="muted">
          What happened with Priya?
        </T>
        {(
          [
            ['Catchup', 168, 50],
            ['Performance', 222, 66],
            ['Meeting', 292, 50],
            ['Comment', 346, 54],
          ] as const
        ).map(([label, x, w], i) => (
          <Pill
            key={label}
            x={x}
            y={29}
            w={w}
            h={20}
            label={label}
            tone={(['gold', 'blue', 'green', 'slate'] as const)[i]}
            size={8}
          />
        ))}
      </Card>
      <path d="M34 62 V150" className="stroke-brand-300" strokeWidth={1.4} />
      <Mark cx={34} cy={76} kind="meeting" r={11} />
      <T x={58} y={72} size={10} bold>
        Migration Go or No-Go
      </T>
      <T x={182} y={72.6} size={8} tone="muted">
        8 December
      </T>
      <T x={58} y={87} size={8.4}>
        Priya presented the rollback plan. Agreed to go market by market.
      </T>
      <Mark cx={34} cy={126} kind="comment" r={11} />
      <T x={58} y={122} size={10} bold>
        Your comment
      </T>
      <T x={138} y={122.6} size={8} tone="muted">
        24 November
      </T>
      <T x={58} y={137} size={8.4}>
        Mentored Ella through a first on-call week, without being asked.
      </T>
    </Scene>
  );
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const YEAR: [number, Mood][] = [
  [0, 'Okay'],
  [1, 'Good'],
  [2, 'Good'],
  [3, 'Okay'],
  [4, 'Good'],
  [5, 'Great'],
  [6, 'Okay'],
  [8, 'Tough'],
  [9, 'Good'],
  [10, 'Okay'],
  [11, 'Good'],
];
const LEVEL: Record<Mood, number> = { Great: 0, Good: 9, Okay: 22, Tough: 36, Rough: 46 };

export function YearScene() {
  const at = (m: number) => 84 + m * 27.5;
  const line = YEAR.map(([m, mood], i) => `${i ? 'L' : 'M'}${at(m)} ${56 + LEVEL[mood]}`).join(' ');
  return (
    <Scene w={420} h={210}>
      <Card x={12} y={10} w={396} h={190} r={12}>
        <Label x={24} y={26} size={13} weight={800} tone="strong">
          2026
        </Label>
        <T x={62} y={26.6} size={8} tone="muted">
          11 catchups, mostly good or okay
        </T>
        {MONTHS.map((m, i) => (
          <g key={m}>
            <T x={at(i)} y={44} size={7.4} bold anchor="middle" tone={i === 11 ? 'accent' : 'body'}>
              {m}
            </T>
            {i ? (
              <path
                d={`M${at(i) - 13.75} 50 V194`}
                className="stroke-slate-200"
                strokeWidth={0.6}
              />
            ) : null}
          </g>
        ))}
        <path
          d={line}
          className="fill-none stroke-brand-500"
          strokeWidth={2}
          strokeLinejoin="round"
        />
        {YEAR.map(([m, mood]) => (
          <Face key={m} cx={at(m)} cy={56 + LEVEL[mood]} r={7} mood={mood} />
        ))}
        <T x={22} y={74} size={8.4} bold>
          Mood
        </T>
        {(
          [
            ['Performance', 118, 'performance', [1, 6, 11]],
            ['Meetings', 142, 'meeting', [2, 5, 8, 11]],
            ['Comments', 166, 'comment', [1, 4, 9, 10]],
          ] as [string, number, RecordKind, number[]][]
        ).map(([name, y, kind, months]) => (
          <g key={name}>
            <path d={`M20 ${y - 12} H402`} className="stroke-slate-200" strokeWidth={0.6} />
            <T x={22} y={y} size={7.8} bold>
              {name}
            </T>
            {months.map((m) => (
              <Mark key={m} cx={at(m)} cy={y} kind={kind} r={7} />
            ))}
          </g>
        ))}
        <path d="M20 178 H402" className="stroke-slate-200" strokeWidth={0.6} />
        <T x={22} y={188} size={7.8} bold>
          Files
        </T>
        <rect x={at(9) - 5} y={183} width={10} height={10} rx={3} className="fill-brand-300" />
        <rect x={at(11) - 5} y={183} width={10} height={10} rx={3} className="fill-brand-300" />
      </Card>
    </Scene>
  );
}

export function ConnectedFilesScene() {
  return (
    <Scene w={420} h={178}>
      {(
        [
          ['You', 14, true],
          ['Owen, on your team', 216, false],
        ] as const
      ).map(([who, x, sees]) => (
        <g key={who}>
          <T x={x + 4} y={18} size={9} bold>
            {who}
          </T>
          <Card x={x} y={30} w={190} h={134}>
            <T x={x + 14} y={46} size={9} bold>
              Staff Engineer Expectations
            </T>
            <T x={x + 14} y={58} size={7.4} tone="muted">
              livedocuments
            </T>
            <path d={`M${x} 68 H${x + 190}`} className="stroke-slate-200" strokeWidth={0.75} />
            {sees ? (
              <>
                <T x={x + 14} y={82} size={8.2} bold>
                  What We Expect
                </T>
                <Lines x={x + 14} y={94} widths={[160, 152, 158, 96]} />
                <Lines x={x + 14} y={134} widths={[150, 120]} />
              </>
            ) : (
              <>
                <g className="fill-none stroke-slate-500" strokeWidth={1.4}>
                  <rect x={x + 86} y={98} width={18} height={14} rx={3} />
                  <path d={`M${x + 90} 98 v-4 a5 5 0 0 1 10 0 v4`} />
                </g>
                <T x={x + 95} y={128} size={8.2} anchor="middle">
                  You don’t have access to this file
                </T>
              </>
            )}
          </Card>
        </g>
      ))}
    </Scene>
  );
}

const COLOURS: [string, string, string][] = [
  ['Gold', '#5c4300', '#f5c518'],
  ['Forest', '#06281e', '#65a30d'],
  ['Ocean', '#062f42', '#22b8d6'],
  ['Ember', '#43120a', '#ea6d2e'],
  ['Graphite', '#101624', '#8a96ab'],
  ['Sky', '#0b4a70', '#66bdf0'],
  ['Navy', '#091833', '#4f8bf0'],
  ['Copper', '#3b2113', '#c98f61'],
];

export function StyleScene() {
  return (
    <Scene w={420} h={214}>
      <Card x={92} y={8} w={236} h={198} r={12} lift>
        <T x={106} y={26} size={11.5} bold>
          Style
        </T>
        <T x={106} y={44} size={8} bold>
          Colour
        </T>
        {COLOURS.map(([name, dark, light], i) => {
          const x = 106 + (i % 4) * 53;
          const y = 52 + Math.floor(i / 4) * 38;
          return (
            <g key={name}>
              {i === 0 ? (
                <rect
                  x={x - 3}
                  y={y - 3}
                  width={54}
                  height={36}
                  rx={7}
                  className="fill-brand-100 stroke-brand-700"
                  strokeWidth={1.1}
                />
              ) : null}
              <rect x={x} y={y} width={48} height={18} rx={5} style={{ fill: dark }} />
              <path
                d={`M${x + 30} ${y + 18} L${x + 40} ${y} H${x + 43} Q${x + 48} ${y} ${x + 48} ${y + 5} V${y + 13} Q${x + 48} ${y + 18} ${x + 43} ${y + 18} Z`}
                style={{ fill: light }}
              />
              <T x={x + 24} y={y + 26} size={7} bold anchor="middle">
                {name}
              </T>
            </g>
          );
        })}
        <T x={106} y={138} size={8} bold>
          Backdrop
        </T>
        {['Dots', 'Grid', 'Lines', 'Plain'].map((name, i) => {
          const x = 106 + i * 53;
          return (
            <g key={name}>
              <rect
                x={x}
                y={146}
                width={48}
                height={28}
                rx={5}
                className={
                  i === 0 ? 'fill-brand-50 stroke-brand-700' : 'fill-slate-50 stroke-slate-200'
                }
                strokeWidth={i === 0 ? 1.1 : 0.75}
              />
              {i === 0
                ? [0, 1, 2, 3].flatMap((c) =>
                    [0, 1, 2].map((r) => (
                      <circle
                        key={`${c}${r}`}
                        cx={x + 9 + c * 10}
                        cy={152 + r * 8}
                        r={0.9}
                        className="fill-slate-400"
                      />
                    )),
                  )
                : null}
              {i === 1 ? (
                <path
                  d={`M${x + 12} 146 v28 M${x + 24} 146 v28 M${x + 36} 146 v28 M${x} 155 h48 M${x} 165 h48`}
                  className="stroke-slate-300"
                  strokeWidth={0.6}
                />
              ) : null}
              {i === 2 ? (
                <path
                  d={`M${x} 153 h48 M${x} 160 h48 M${x} 167 h48`}
                  className="stroke-slate-300"
                  strokeWidth={0.6}
                />
              ) : null}
              <T x={x + 24} y={183} size={7} bold anchor="middle">
                {name}
              </T>
            </g>
          );
        })}
      </Card>
    </Scene>
  );
}
