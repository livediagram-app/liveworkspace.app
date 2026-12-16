// The Courses page's card drawings (docs/specs/019-marketing/marketing-site.md "Feature pages", `courses`;
// docs/specs/030-knowledgebase/courses.md): a course made of the knowledgebase's own pages, the ten question
// styles, Draft for Me, taking a course, Read Again, assigning and tracking, a team's Courses tab, and agents.
import {
  Agent,
  Arrow,
  Avatar,
  Bars,
  Button,
  PageGlyph,
  Pill,
  Scene,
  Sheet,
  Tick,
  Txt,
  at,
} from './kit';

/** The page tree on the left; three of its pages, in reading order, become the course on the right. */
export function FromPagesArt() {
  const pages = ['Expenses', 'Security Basics', 'Time Off'];
  return (
    <Scene>
      <Sheet x={20} y={10} w={104} h={76}>
        <Txt x={28} y={23} size={5.8} weight={700} tone="quiet">
          HANDBOOK
        </Txt>
        {['Welcome', ...pages, 'Holidays'].map((p, i) => (
          <g key={p}>
            <PageGlyph x={28} y={29 + i * 11} />
            <Txt x={38} y={35 + i * 11} size={6.2} weight={pages.includes(p) ? 700 : 500}>
              {p}
            </Txt>
          </g>
        ))}
      </Sheet>
      <Arrow x1={130} x2={160} y={48} delay={0.4} />
      <Sheet x={168} y={14} w={112} h={68} lime>
        <Txt x={176} y={27} size={6.4} weight={700}>
          New Starter Course
        </Txt>
        {pages.map((p, i) => (
          <g key={p} className="kb-in" style={at(0.7 + i * 0.25)}>
            <circle cx={180} cy={39 + i * 13} r={4.5} className="fill-brand-700" />
            <Txt x={180} y={41.2 + i * 13} size={5.6} weight={700} anchor="middle">
              <tspan className="fill-white">{String(i + 1)}</tspan>
            </Txt>
            <Txt x={190} y={41.4 + i * 13} size={6.2} weight={600}>
              {p}
            </Txt>
          </g>
        ))}
      </Sheet>
    </Scene>
  );
}

/** The Add a Question gallery's five groups, each a tile with a style in it. */
export function QuestionStylesArt() {
  const tiles: readonly [string, string][] = [
    ['Pick an Answer', 'Multiple Choice'],
    ['Arrange', 'Put in Order'],
    ['Type an Answer', 'Fill the Gap'],
    ['On the Page', 'Spot It'],
    ['From a Person', 'Sign-off'],
  ];
  return (
    <Scene>
      {tiles.map(([group, style], i) => {
        const x = 12 + i * 56;
        return (
          <g key={group} className="kb-in" style={at(0.2 + i * 0.2)}>
            <Sheet x={x} y={18} w={52} h={60} lime={i === 0}>
              <rect
                x={x + 6}
                y={24}
                width={40}
                height={22}
                rx={3}
                className="fill-slate-100 dark:fill-slate-700"
              />
              <Bars x={x + 10} y={30} widths={[24, 16]} delay={0.4 + i * 0.2} />
              <Txt x={x + 26} y={58} size={5.4} weight={700} anchor="middle">
                {style}
              </Txt>
              <Txt x={x + 26} y={68} size={4.8} weight={500} tone="quiet" anchor="middle">
                {group}
              </Txt>
            </Sheet>
          </g>
        );
      })}
    </Scene>
  );
}

/** Draft for Me: the page's words become drafted questions, each waiting with Add to Course. */
export function DraftForMeArt() {
  return (
    <Scene>
      <Sheet x={20} y={12} w={96} h={72}>
        <Txt x={28} y={25} size={6.4} weight={700}>
          Security Basics
        </Txt>
        <Bars x={28} y={32} widths={[78, 70, 74, 52, 66]} />
      </Sheet>
      <Arrow x1={122} x2={150} y={48} delay={0.6} />
      {['Who do you report a lost laptop to?', 'True or false: share your password'].map((q, i) => (
        <g key={q} className="kb-in" style={at(0.9 + i * 0.35)}>
          <rect
            x={156}
            y={12 + i * 38}
            width={128}
            height={32}
            rx={5}
            strokeWidth={0.9}
            strokeDasharray="3 2"
            className="fill-brand-50 stroke-brand-500 dark:fill-brand-950 dark:stroke-brand-400"
          />
          <Txt x={163} y={24 + i * 38} size={5.6} weight={600}>
            {q}
          </Txt>
          <Pill x={163} y={29 + i * 38} w={52} h={10} tone="brand" delay={1.2 + i * 0.35}>
            Add to Course
          </Pill>
        </g>
      ))}
    </Scene>
  );
}

/** Taking a course: the page, then its question; a wrong answer says Not Quite and points back to the passage. */
export function TakeItArt() {
  return (
    <Scene>
      <Sheet x={20} y={10} w={120} h={76}>
        <Txt x={28} y={23} size={6.4} weight={700}>
          Expenses
        </Txt>
        <Bars x={28} y={30} widths={[96, 88]} />
        <rect
          x={26}
          y={42}
          width={104}
          height={9}
          rx={2}
          className="kb-pop fill-orange-200 dark:fill-orange-700/60"
          style={at(1.2)}
        />
        <Txt x={29} y={48.6} size={5.4} weight={600}>
          Lunch is £40 a head, approved first
        </Txt>
        <Bars x={28} y={58} widths={[90, 70, 84]} />
      </Sheet>
      <Sheet x={150} y={14} w={132} h={68}>
        <Txt x={158} y={27} size={6.2} weight={700}>
          The most for a team lunch?
        </Txt>
        <rect
          x={158}
          y={33}
          width={116}
          height={13}
          rx={3}
          strokeWidth={1}
          className="fill-orange-50 stroke-orange-500 dark:fill-orange-950 dark:stroke-orange-400"
        />
        <Txt x={164} y={41.6} size={5.8} weight={600}>
          £30, no approval needed
        </Txt>
        <g className="kb-in" style={at(1)}>
          <Txt x={158} y={58} size={6} weight={700}>
            Not quite. Look again at the page.
          </Txt>
          <Button x={158} y={64} w={46}>
            Try Again
          </Button>
          <Button x={210} y={64} w={40}>
            Show Me
          </Button>
        </g>
      </Sheet>
    </Scene>
  );
}

/** A page in a course changes: the people who finished that step read it again. */
export function ReadAgainArt() {
  const people: readonly [string, string][] = [
    ['B', 'fill-sky-600'],
    ['Z', 'fill-violet-600'],
    ['S', 'fill-emerald-700'],
  ];
  return (
    <Scene>
      <Sheet x={20} y={14} w={110} h={68}>
        <Txt x={28} y={27} size={6.4} weight={700}>
          Expenses
        </Txt>
        <Bars x={28} y={34} widths={[88, 80, 70]} />
        <Pill x={28} y={60} w={94} h={12} tone="due" delay={0.7}>
          Ask Everyone to Read Again
        </Pill>
      </Sheet>
      <Arrow x1={136} x2={164} y={48} delay={1} />
      {people.map(([initial, fill], i) => (
        <g key={initial} className="kb-in" style={at(1.2 + i * 0.2)}>
          <Avatar cx={182} cy={26 + i * 22} fill={fill} initial={initial} />
          <Pill x={194} y={20 + i * 22} w={58} h={12} tone="due" delay={1.3 + i * 0.2}>
            Read Again
          </Pill>
        </g>
      ))}
    </Scene>
  );
}

/** Assigning and tracking: who a course is for, its due date, and each person's progress. */
export function AssignTrackArt() {
  const rows: readonly [string, string, string, 'verified' | 'plain' | 'due'][] = [
    ['B', 'fill-sky-600', 'Passed', 'verified'],
    ['Z', 'fill-violet-600', '3 of 7', 'plain'],
    ['S', 'fill-emerald-700', 'Overdue', 'due'],
  ];
  return (
    <Scene>
      <Sheet x={20} y={12} w={100} h={72} lime>
        <Txt x={28} y={25} size={5.8} weight={700} tone="quiet">
          WHO IT IS FOR
        </Txt>
        {['Everyone in the Team', 'Chosen People', 'The Organisation'].map((a, i) => (
          <g key={a}>
            <circle
              cx={31}
              cy={34 + i * 11}
              r={2.6}
              strokeWidth={0.9}
              className={
                i === 1
                  ? 'fill-brand-700 stroke-brand-700'
                  : 'fill-white stroke-slate-400 dark:fill-slate-800'
              }
            />
            <Txt x={37} y={36 + i * 11} size={5.8} weight={i === 1 ? 700 : 500}>
              {a}
            </Txt>
          </g>
        ))}
        <Txt x={28} y={77} size={5.8} weight={600} tone="brand">
          Due 31 January
        </Txt>
      </Sheet>
      <Sheet x={132} y={12} w={150} h={72}>
        <Txt x={140} y={25} size={5.8} weight={700} tone="quiet">
          LEARNERS
        </Txt>
        {rows.map(([initial, fill, state, tone], i) => (
          <g key={initial} className="kb-in" style={at(0.4 + i * 0.25)}>
            <Avatar cx={146} cy={37 + i * 15} r={5} fill={fill} initial={initial} />
            <Bars x={156} y={35.5 + i * 15} widths={[50]} delay={0.5 + i * 0.25} />
            <Pill x={232} y={31.5 + i * 15} w={42} tone={tone} delay={0.7 + i * 0.25}>
              {state}
            </Pill>
          </g>
        ))}
      </Sheet>
    </Scene>
  );
}

/** A team's Courses tab in the Explorer: each course with how many of the team have passed. */
export function AcrossTeamsArt() {
  const courses: readonly [string, number][] = [
    ['New Starter Course', 0.8],
    ['Security Basics', 0.55],
    ['Incident Response', 0.3],
  ];
  return (
    <Scene>
      <Sheet x={20} y={10} w={260} h={76}>
        <Txt x={28} y={23} size={6.4} weight={700}>
          Support Team
        </Txt>
        <Pill x={84} y={16} w={40} tone="brand" delay={0.3}>
          Courses
        </Pill>
        {courses.map(([name, share], i) => (
          <g key={name} className="kb-in" style={at(0.5 + i * 0.25)}>
            <Txt x={28} y={41 + i * 15} size={6.2} weight={600}>
              {name}
            </Txt>
            <rect
              x={130}
              y={37 + i * 15}
              width={110}
              height={5}
              rx={2.5}
              className="fill-slate-100 dark:fill-slate-700"
            />
            <rect
              x={130}
              y={37 + i * 15}
              width={110 * share}
              height={5}
              rx={2.5}
              className="fill-brand-500 dark:fill-brand-400"
            />
            <Txt x={272} y={41.6 + i * 15} size={5.8} weight={600} tone="quiet" anchor="end">
              {`${Math.round(share * 100)}%`}
            </Txt>
          </g>
        ))}
      </Sheet>
    </Scene>
  );
}

/** Agents build, people answer: an agent lists the courses and gives one to chosen people; a person takes it. */
export function AgentsCoursesArt() {
  return (
    <Scene>
      <Agent x={20} y={16} s={20} />
      <rect
        x={48}
        y={14}
        width={110}
        height={13}
        rx={3.5}
        className="fill-slate-800 dark:fill-slate-700"
      />
      <Txt x={54} y={23} size={6.2} weight={600} mono tone="brand">
        list_knowledge_courses
      </Txt>
      <rect
        x={48}
        y={31}
        width={110}
        height={13}
        rx={3.5}
        className="fill-slate-800 dark:fill-slate-700"
      />
      <Txt x={54} y={40} size={6.2} weight={600} mono tone="brand">
        assign_knowledge_course
      </Txt>
      <Arrow x1={164} x2={190} y={30} delay={0.6} />
      <Sheet x={196} y={12} w={86} h={36} lime>
        <Txt x={204} y={25} size={6.2} weight={700}>
          Security Basics
        </Txt>
        <Txt x={204} y={37} size={5.6} weight={500} tone="quiet">
          For 3 chosen people
        </Txt>
      </Sheet>
      <g className="kb-in" style={at(1.2)}>
        <Avatar cx={208} cy={70} fill="fill-sky-600" initial="B" />
        <Txt x={220} y={72} size={6.2} weight={600}>
          Bo answers
        </Txt>
        <Tick cx={268} cy={70} delay={1.5} />
      </g>
    </Scene>
  );
}
