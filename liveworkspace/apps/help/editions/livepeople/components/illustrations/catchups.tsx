import { Label, Scene } from '@liveworkspace/help-site/art/primitives';
import {
  ActionRow,
  Btn,
  Card,
  Choice,
  Face,
  Head,
  Lines,
  Mark,
  MOODS,
  Pill,
  Portrait,
  ReminderRow,
  T,
  type Mood,
  type PersonName,
} from './kit';

// The figures of a catchup: its window, a draft, how someone seemed, notes and what is marked to share, themes,
// actions, reminders, what the next one needs, how often you meet, and the summary email.

/** A window over the file, its dark gold bar naming the catchup. */
function CatchupBar({ title }: { title: string }) {
  return (
    <g>
      <path d="M0 30V10A10 10 0 0 1 10 0H410A10 10 0 0 1 420 10V30Z" style={{ fill: '#6b4e00' }} />
      <Portrait x={10} y={5} size={20} />
      <g className="help-art-as-drawn">
        <Label x={38} y={15.5} size={11} weight={800} className="fill-white">
          {title}
        </Label>
      </g>
    </g>
  );
}

function MoodRow({ x, y, w, on }: { x: number; y: number; w: number; on: Mood }) {
  const each = (w - 16) / 5;
  return (
    <g>
      {MOODS.map((mood, i) => {
        const at = x + i * (each + 4);
        const chosen = mood === on;
        return (
          <g key={mood}>
            <rect
              x={at}
              y={y}
              width={each}
              height={24}
              rx={6}
              className={chosen ? 'fill-brand-100 stroke-brand-700' : 'fill-white stroke-slate-200'}
              strokeWidth={chosen ? 1.2 : 0.75}
            />
            <Face cx={at + 11} cy={y + 12} r={6.2} mood={mood} />
            <T x={at + 19.5} y={y + 12.4} size={6.8} bold>
              {mood}
            </T>
          </g>
        );
      })}
    </g>
  );
}

export function CatchupScene() {
  return (
    <Scene w={420} h={276}>
      <CatchupBar title="Catchup With Priya" />
      <Card x={10} y={38} w={272} h={202}>
        <T x={22} y={53} size={9.5} bold>
          Catchup, Thursday 31 December
        </T>
        <T x={22} y={65} size={7.2} tone="muted">
          Started 10:30, saved just now
        </T>
        <T x={22} y={80} size={7.8} bold>
          How Is Priya Doing?
        </T>
        <MoodRow x={20} y={87} w={252} on="Good" />
        <T x={22} y={124} size={7.8} bold>
          Notes
        </T>
        <T x={22} y={137} size={8.2} bold tone="body">
          Phase two of the migration
        </T>
        <Lines x={22} y={145} widths={[236, 150]} />
        <T x={22} y={169} size={8.2} bold tone="body">
          Path to Staff
        </T>
        <Lines x={22} y={177} widths={[220, 186]} />
        <T x={22} y={201} size={7.8} bold>
          Actions
        </T>
        <ActionRow
          x={22}
          y={219}
          w={248}
          text="Agree January dates with payments"
          due="Due 12 Jan"
          who="PN"
        />
      </Card>
      <Card x={290} y={38} w={120} h={78}>
        <T x={300} y={53} size={8.6} bold>
          Reminders
        </T>
        <ReminderRow x={300} y={72} text="The design intro" />
        <ReminderRow x={300} y={94} text="Thanks for on-call" />
      </Card>
      <Card x={290} y={124} w={120} h={116}>
        <Face cx={306} cy={141} r={7} mood="Good" />
        <T x={318} y={137} size={8.6} bold>
          Last Time
        </T>
        <T x={318} y={147} size={7} tone="muted">
          17 December
        </T>
        <Lines x={300} y={160} widths={[96, 90, 60]} />
        <Head x={300} y={193}>
          Still Open
        </Head>
        <ActionRow x={300} y={208} w={104} text="Move clean-up" />
        <ActionRow x={300} y={225} w={104} text="Design leads" />
      </Card>
      <path d="M0 248H420V266A10 10 0 0 1 410 276H10A10 10 0 0 1 0 266Z" className="fill-white" />
      <T x={14} y={262.4} size={8} bold>
        Add a reminder for next time
      </T>
      <Btn x={262} y={252} w={62} label="Save Draft" />
      <Btn x={330} y={252} w={78} label="Finish Catchup" gold />
    </Scene>
  );
}

export function DraftScene() {
  return (
    <Scene w={420} h={124}>
      <path d="M34 18 V110" className="stroke-brand-300" strokeWidth={1.4} />
      <Mark cx={34} cy={36} kind="catchup" r={11} />
      <rect
        x={58}
        y={14}
        width={340}
        height={44}
        rx={9}
        className="fill-white stroke-brand-600"
        strokeDasharray="4 3"
        strokeWidth={1}
      />
      <T x={72} y={30} size={9.6} bold>
        Thursday 31 December
      </T>
      <Pill x={184} y={29.6} label="Draft" />
      <T x={72} y={45} size={7.8} tone="muted">
        Counts towards nothing until you finish it
      </T>
      <Mark cx={34} cy={90} kind="catchup" r={11} />
      <Card x={58} y={68} w={340} h={44}>
        <Face cx={76} cy={90} r={9} mood="Good" />
        <T x={92} y={84} size={9.6} bold>
          Thursday 17 December
        </T>
        <T x={92} y={98} size={7.8} tone="muted">
          Catchup, 40 minutes
        </T>
        <T x={388} y={90.4} size={8} bold anchor="end">
          Feeling good
        </T>
      </Card>
    </Scene>
  );
}

export function SentimentScene() {
  return (
    <Scene w={420} h={74}>
      <Card x={10} y={8} w={400} h={58}>
        <T x={22} y={22} size={8.6} bold>
          How Is Priya Doing?
        </T>
        <g transform="translate(0 0)">
          <MoodRow x={20} y={32} w={380} on="Good" />
        </g>
      </Card>
    </Scene>
  );
}

export function NotesScene() {
  const sections = [
    { title: 'Phase two of the migration', shared: true, lines: [250, 180] },
    { title: 'Path to Staff', shared: false, lines: [236, 262, 120] },
    { title: 'On-call', shared: true, lines: [214] },
  ];
  let y = 14;
  return (
    <Scene w={420} h={188}>
      {sections.map((s) => {
        const h = 32 + s.lines.length * 8;
        const at = y;
        y += h + 9;
        return (
          <g key={s.title}>
            <Card x={14} y={at} w={392} h={h} gold={s.shared}>
              <T x={28} y={at + 14} size={9.2} bold>
                {s.title}
              </T>
              <Lines x={28} y={at + 25} widths={s.lines} />
              <Pill
                x={s.shared ? 338 : 342}
                y={at + 14}
                label={s.shared ? 'To share' : 'Private'}
                tone={s.shared ? 'gold' : 'slate'}
              />
            </Card>
          </g>
        );
      })}
    </Scene>
  );
}

export function ThemesScene() {
  const themes = [
    ['Migration', 8],
    ['Staff Path', 6],
    ['On-Call', 5],
    ['Workload', 3],
  ] as const;
  return (
    <Scene w={420} h={150}>
      <Card x={70} y={10} w={280} h={130} r={12}>
        <T x={86} y={28} size={11} bold>
          What Keeps Coming Up
        </T>
        {themes.map(([name, n], i) => (
          <g key={name}>
            <T x={86} y={47 + i * 24} size={8.6} tone="strong">
              {name}
            </T>
            <T x={334} y={47 + i * 24} size={8} anchor="end" tone="muted">
              {`${n} catchups`}
            </T>
            <rect
              x={86}
              y={54 + i * 24}
              width={248}
              height={5}
              rx={2.5}
              className="fill-slate-100"
            />
            <rect
              x={86}
              y={54 + i * 24}
              width={31 * n}
              height={5}
              rx={2.5}
              className="fill-brand-500"
            />
          </g>
        ))}
      </Card>
    </Scene>
  );
}

export function ActionsScene() {
  return (
    <Scene w={420} h={132}>
      <Card x={40} y={10} w={340} h={112} r={12}>
        <T x={56} y={27} size={9.6} bold>
          Actions
        </T>
        <ActionRow
          x={56}
          y={46}
          w={308}
          text="Agree January dates with payments"
          due="Due 12 Jan"
          who="PN"
        />
        <ActionRow
          x={56}
          y={72}
          w={308}
          text="Find a cross-team project for Priya to lead"
          due="Due 22 Jan"
          who="TM"
        />
        <T x={56} y={101} size={9} bold tone="accent">
          + Add Action
        </T>
      </Card>
    </Scene>
  );
}

export function ActionListScene() {
  const rows: [PersonName, string, string, string, boolean][] = [
    ['Priya', 'Move search clean-up to Owen', 'Due 22 Dec, overdue', 'TM', true],
    ['Owen', 'Book the design course', 'Due 6 Jan', 'TM', false],
    ['Priya', 'Introduce Priya to the design leads', 'Due 8 Jan', 'TM', false],
    ['Ella', 'Pick a first on-call week', 'No date', 'EM', false],
  ];
  return (
    <Scene w={420} h={172}>
      <Card x={14} y={10} w={392} h={152} r={12}>
        <Pill x={28} y={26} label="Everyone" tone="slate" size={8} h={16} />
        <Pill x={88} y={26} label="Open" tone="gold" size={8} h={16} />
        {rows.map(([who, text, due, owner, late], i) => (
          <g key={text}>
            <path d={`M14 ${40 + i * 30} H406`} className="stroke-slate-200" strokeWidth={0.75} />
            <ActionRow x={28} y={55 + i * 30} w={300} text={text} due={due} late={late} />
            <Portrait x={318} y={47 + i * 30} size={16} who={who} />
            <T x={340} y={55.4 + i * 30} size={8} bold>
              {who}
            </T>
            <circle
              cx={388}
              cy={55 + i * 30}
              r={7}
              style={{ fill: owner === 'TM' ? '#4338ca' : '#0f766e' }}
            />
            <g className="help-art-as-drawn">
              <Label
                x={388}
                y={55.4 + i * 30}
                size={6}
                weight={700}
                anchor="middle"
                className="fill-white"
              >
                {owner}
              </Label>
            </g>
          </g>
        ))}
      </Card>
    </Scene>
  );
}

export function RemindersScene() {
  return (
    <Scene w={420} h={112}>
      <Card x={14} y={12} w={186} h={88} r={12}>
        <T x={28} y={29} size={9.6} bold>
          Reminders
        </T>
        <ReminderRow x={28} y={50} text="Ask how the design intro went" set="Set 17 December" />
        <ReminderRow x={28} y={78} text="Thank Priya for on-call" set="Set 28 December" />
      </Card>
      <g
        className="fill-none stroke-brand-700"
        strokeWidth={1.6}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M206 40 H232 M226 35 L232 40 L226 45" />
        <path d="M206 74 H232 M226 69 L232 74 L226 79" />
      </g>
      <Card x={240} y={26} w={166} h={28}>
        <T x={254} y={40.4} size={8.8} bold>
          Ticked: brought up and done
        </T>
      </Card>
      <Card x={240} y={60} w={166} h={28} gold>
        <T x={254} y={74.4} size={8.8} bold>
          Moved to the catchup after
        </T>
      </Card>
    </Scene>
  );
}

export function NextCatchupScene() {
  return (
    <Scene w={420} h={150}>
      <Card x={10} y={10} w={400} h={130} r={12} gold>
        <rect x={22} y={22} width={28} height={28} rx={6} className="fill-brand-100" />
        <T x={36} y={31} size={6.8} bold anchor="middle" tone="accent">
          Dec
        </T>
        <T x={36} y={42} size={11} bold anchor="middle" tone="accent">
          31
        </T>
        <T x={60} y={31} size={11} bold>
          Catchup Today at 10:30
        </T>
        <T x={60} y={44} size={8} tone="muted">
          45 minutes. Here is what to bring.
        </T>
        <Btn x={318} y={24} w={80} h={24} label="Start Catchup" gold />
        <path d="M22 60 H398" className="stroke-slate-200" strokeWidth={0.75} />
        <Head x={22} y={72}>
          Reminders
        </Head>
        <ReminderRow x={22} y={90} text="The design intro" set="Set 17 December" />
        <ReminderRow x={22} y={116} text="Thanks for on-call" set="Set 28 December" />
        <Head x={148} y={72}>
          Still Open
        </Head>
        <ActionRow
          x={148}
          y={90}
          w={116}
          text="Move search clean-up"
          due="Due 22 Dec, overdue"
          late
        />
        <ActionRow x={148} y={116} w={116} text="Meet design leads" due="Due 8 Jan" />
        <Head x={280} y={72}>
          Last Time
        </Head>
        <rect x={278} y={80} width={120} height={46} rx={7} className="fill-emerald-100" />
        <Face cx={292} cy={94} r={7} mood="Good" />
        <Lines x={305} y={90} widths={[84, 78, 84, 40]} />
      </Card>
    </Scene>
  );
}

export function RhythmScene() {
  const days = [0, 1, 2, 3, 4, 5];
  return (
    <Scene w={420} h={146}>
      <T x={16} y={18} size={8.6} bold>
        How Often Do You Catch Up?
      </T>
      {['Weekly', 'Fortnightly', 'Monthly', 'None'].map((label, i) => (
        <Choice key={label} x={14 + i * 99} y={28} w={95} label={label} on={i === 1} />
      ))}
      <path d="M34 88 H386" className="stroke-slate-300" strokeWidth={1.4} />
      {days.map((d) => {
        const x = 40 + d * 58;
        const next = d === 4;
        const nudge = d === 5;
        return (
          <g key={d}>
            {nudge ? (
              <g>
                <rect
                  x={x - 11}
                  y={77}
                  width={22}
                  height={22}
                  rx={7}
                  className="fill-brand-100 stroke-brand-600"
                  strokeWidth={1}
                />
                <path
                  d={`M${x - 4} 91 V87 a4 4 0 0 1 8 0 V91 Z M${x - 1.4} 93.4 h2.8`}
                  className="fill-none stroke-brand-800 dark:stroke-(--help-art-brand-200)"
                  strokeWidth={1.1}
                />
              </g>
            ) : next ? (
              <circle
                cx={x}
                cy={88}
                r={10}
                className="fill-white stroke-brand-600"
                strokeDasharray="3 2"
                strokeWidth={1.3}
              />
            ) : (
              <Mark cx={x} cy={88} kind="catchup" r={10} />
            )}
            <T x={x} y={112} size={7.6} anchor="middle" bold={next || nudge}>
              {['5 Nov', '19 Nov', '3 Dec', '17 Dec', '31 Dec', '4 Jan'][d]}
            </T>
            {next || nudge ? (
              <T x={x} y={124} size={7.2} anchor="middle" tone="muted">
                {next ? 'Next one due' : 'Nudge to you'}
              </T>
            ) : null}
          </g>
        );
      })}
    </Scene>
  );
}

export function SummaryEmailScene() {
  return (
    <Scene w={420} h={206}>
      <Card x={12} y={10} w={246} h={186} r={10} lift>
        <T x={26} y={26} size={7.6} tone="muted">
          To: priya@example.com
        </T>
        <T x={26} y={41} size={9.8} bold>
          Your catchup on 17 December 2026
        </T>
        <path d="M12 52 H258" className="stroke-slate-200" strokeWidth={0.75} />
        <T x={26} y={67} size={8.8} bold>
          Actions we agreed
        </T>
        <T x={26} y={81} size={8}>
          Draft the phase two plan (by 12 January 2027)
        </T>
        <T x={26} y={94} size={8}>
          Share the Staff expectations
        </T>
        <T x={26} y={114} size={8.8} bold>
          Notes
        </T>
        <T x={26} y={128} size={8} bold tone="body">
          Phase two of the migration
        </T>
        <Lines x={26} y={137} widths={[210, 196, 120]} />
      </Card>
      <T x={272} y={24} size={8.6} bold>
        Never in it
      </T>
      {['How they seemed', 'Performance entries', 'Private notes', 'Themes', 'Reminders'].map(
        (item, i) => (
          <g key={item}>
            <Card x={270} y={34 + i * 32} w={138} h={26}>
              <path
                d={`M281 ${43 + i * 32} l8 8 M289 ${43 + i * 32} l-8 8`}
                className="stroke-rose-600"
                strokeWidth={1.6}
                strokeLinecap="round"
              />
              <T x={299} y={47.4 + i * 32} size={8.4} bold>
                {item}
              </T>
            </Card>
          </g>
        ),
      )}
    </Scene>
  );
}
