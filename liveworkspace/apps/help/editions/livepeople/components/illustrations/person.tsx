import { Label, Scene } from '@liveworkspace/help-site/art/primitives';
import {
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
// the Year, the Dashboard, connected files, Style, the file itself and what each plan allows.

const VIEWS = ['Timeline', 'Year', 'Dashboard', 'Performance'];

/** The bar at the foot of a person's file, with its four views. */
function ViewBar({ y, on }: { y: number; on: string }) {
  const wide = (view: string) => view.length * 5 + 16;
  return (
    <g>
      <rect x={0} y={y} width={420} height={24} className="fill-slate-100" />
      {VIEWS.map((view, i) => {
        const w = wide(view);
        const at = VIEWS.slice(0, i).reduce((x, before) => x + wide(before) + 4, 12);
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
      <T x={408} y={y + 14} size={8.2} anchor="end">
        Inbox
      </T>
      <T x={374} y={y + 14} size={8.2} anchor="end">
        Settings
      </T>
      <T x={330} y={y + 14} size={8.2} anchor="end">
        Search
      </T>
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
      <rect x={0} y={0} width={420} height={26} className="fill-white" />
      <T x={14} y={13.5} size={10} bold tone="accent">
        livepeople
      </T>
      <T x={188} y={13.5} size={9} bold anchor="middle">
        Priya Nair
      </T>
      <Pill x={216} y={13} label="PRIVATE" tone="green" size={6.6} />
      <T x={352} y={13.5} size={8.2} anchor="end">
        Share
      </T>
      <T x={408} y={13.5} size={8.2} anchor="end">
        Thomas
      </T>
      <Banner x={12} y={34} w={396}>
        <Btn x={252} y={64} w={70} label="Connect File" />
        <Btn x={328} y={64} w={70} label="Log Catchup" />
      </Banner>
      <Card x={12} y={102} w={276} h={92} gold>
        <T x={24} y={118} size={9.5} bold>
          Catchup Today at 10:30
        </T>
        <Head x={24} y={138}>
          Reminders
        </Head>
        <Lines x={24} y={148} widths={[70, 58, 64]} />
        <Head x={112} y={138}>
          Still Open
        </Head>
        <Lines x={112} y={148} widths={[72, 50]} />
        <Head x={200} y={138}>
          Last Time
        </Head>
        <Lines x={200} y={148} widths={[74, 74, 46]} />
      </Card>
      <Card x={298} y={102} w={110} h={42}>
        <T x={308} y={116} size={8.4} bold>
          4 Open Actions
        </T>
        <Lines x={308} y={127} widths={[80, 62]} />
      </Card>
      <Card x={298} y={150} w={110} h={44}>
        <T x={308} y={164} size={8.4} bold>
          Performance
        </T>
        <Lines x={308} y={175} widths={[84, 56]} />
      </Card>
      <ViewBar y={206} on="Timeline" />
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
        <Field x={124} y={68} w={121} name="Job Title" value="Senior Engineer" />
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

export function DashboardScene() {
  const notes = [
    ['Energised By', 'fill-emerald-200', ['Leading a project', 'Clear goals']],
    ['Drained By', 'fill-amber-200', ['Two projects at once', 'Night pages']],
    ['Next Year', 'fill-blue-200 dark:fill-blue-900', ['Lead two teams', 'Speak at a meetup']],
  ] as const;
  return (
    <Scene w={420} h={232}>
      <T x={14} y={20} size={11.5} bold>
        Priya at a Glance
      </T>
      <Btn x={262} y={10} w={74} label="Connect File" />
      <Btn x={342} y={10} w={66} label="Create" gold />
      <Card x={12} y={40} w={262} h={116}>
        <T x={24} y={54} size={8.8} bold>
          Career Map Workshop
        </T>
        <T x={24} y={65} size={7.2} tone="muted">
          livediagram, 17 December
        </T>
        {notes.map(([title, colour, items], i) => (
          <g key={title}>
            <rect
              x={22 + i * 82}
              y={74}
              width={78}
              height={74}
              rx={5}
              className="fill-none stroke-slate-400"
              strokeDasharray="3 2"
              strokeWidth={0.8}
            />
            <T x={28 + i * 82} y={84} size={7} bold>
              {title}
            </T>
            {items.map((item, j) => (
              <g key={item}>
                <rect
                  x={27 + i * 82}
                  y={92 + j * 22}
                  width={68}
                  height={17}
                  rx={2}
                  className={colour}
                />
                <T x={31 + i * 82} y={101 + j * 22} size={6.2} tone="strong">
                  {item}
                </T>
              </g>
            ))}
          </g>
        ))}
      </Card>
      <Card x={12} y={164} w={128} h={56}>
        <T x={22} y={177} size={8.2} bold>
          Phase Two Plan
        </T>
        <Lines x={22} y={188} widths={[90, 76, 84]} />
      </Card>
      <Card x={146} y={164} w={128} h={56}>
        <T x={156} y={177} size={8.2} bold>
          Staff Expectations
        </T>
        <Lines x={156} y={188} widths={[96, 88, 60]} />
      </Card>
      <Card x={284} y={40} w={124} h={52}>
        <T x={294} y={54} size={8.2} bold>
          Last Six Catchups
        </T>
        {(['Good', 'Okay', 'Okay', 'Tough', 'Okay', 'Good'] as Mood[]).map((mood, i) => (
          <Face key={i} cx={302 + i * 18} cy={74} r={7} mood={mood} />
        ))}
      </Card>
      <Card x={284} y={100} w={124} h={56}>
        <T x={294} y={114} size={8.2} bold>
          Next Catchup
        </T>
        <T x={294} y={128} size={7.8}>
          Today, 31 December
        </T>
        <T x={294} y={141} size={7.2} tone="muted">
          10:30, 45 minutes
        </T>
      </Card>
      <Card x={284} y={164} w={124} h={56}>
        <T x={294} y={177} size={8.2} bold>
          Open Actions
        </T>
        <Lines x={294} y={188} widths={[96, 80, 90]} />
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

export function FileScene() {
  return (
    <Scene w={420} h={158}>
      <Card x={24} y={28} w={120} h={102}>
        <Portrait x={38} y={42} size={32} />
        <T x={78} y={52} size={9} bold>
          Priya Nair
        </T>
        <T x={78} y={64} size={7.2} tone="muted">
          46 records
        </T>
        <Lines x={38} y={88} widths={[92, 80, 88, 50]} />
      </Card>
      <g
        className="fill-none stroke-brand-700"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M154 66 H184 M178 61 L184 66 L178 71" />
        <path d="M266 92 H236 M242 87 L236 92 L242 97" transform="translate(-52 0)" />
      </g>
      <Card x={196} y={34} w={76} h={90} r={6}>
        <OnePage />
        <T x={234} y={110} size={7.6} bold anchor="middle">
          .livepeople
        </T>
      </Card>
      {['Drive', 'Offline', 'Download'].map((name, i) => (
        <g key={name}>
          <path d={`M274 ${50 + i * 29} H300`} className="stroke-slate-300" strokeWidth={1.2} />
          <Card x={300} y={38 + i * 29} w={96} h={24}>
            <T x={348} y={50.4 + i * 29} size={8.4} bold anchor="middle">
              {name}
            </T>
          </Card>
        </g>
      ))}
    </Scene>
  );
}

function OnePage() {
  return (
    <>
      <Mark cx={210} cy={50} kind="catchup" r={6} />
      <Mark cx={210} cy={68} kind="performance" r={6} />
      <Mark cx={210} cy={86} kind="comment" r={6} />
      <Lines x={221} y={48} widths={[40]} />
      <Lines x={221} y={66} widths={[34]} />
      <Lines x={221} y={84} widths={[38]} />
    </>
  );
}

export function LimitsScene() {
  const rows = [
    ['People, Records and Actions', 'No limit', 'No limit'],
    ['Reviews for Each Person', '2', 'No limit'],
    ['Your Own Rating Scale', 'No', 'Yes'],
  ];
  return (
    <Scene w={420} h={136}>
      <Card x={16} y={12} w={388} h={112} r={10}>
        <T x={258} y={28} size={9} bold anchor="middle">
          Free
        </T>
        <Pill x={332} y={28} label="Pro" tone="gold" size={8.4} />
        {rows.map((row, i) => (
          <g key={row[0]}>
            <path d={`M16 ${42 + i * 27} H404`} className="stroke-slate-200" strokeWidth={0.75} />
            <T x={30} y={56 + i * 27} size={8.6} bold>
              {row[0]}
            </T>
            <T x={258} y={56 + i * 27} size={8.6} anchor="middle">
              {row[1]}
            </T>
            <T x={346} y={56 + i * 27} size={8.6} anchor="middle" bold>
              {row[2]}
            </T>
          </g>
        ))}
      </Card>
    </Scene>
  );
}
