// Know Your Policies Landed (Landing L1 of the Courses designs): a course's question on the page it checks,
// answered right; how many of the team have passed; the CLI listing the courses; and a changed page asking the
// people who passed to read it again (docs/specs/030-knowledgebase/courses.md).
import { ArtPanel, Board, Card, INK, Label, T, Tick, at } from './kit';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';

// The question's three answers; the second is the right one, and the learner picked it.
const OPTIONS: readonly [string, boolean][] = [
  ['£30, with no approval needed', false],
  ['£40, approved by your manager first', true],
  ['Whatever the receipt says', false],
];

// The graduation cap the Courses tab wears, drawn at (x, y), 16 across.
function Cap({ x, y }: { x: number; y: number }) {
  return (
    <path
      d={`M${x} ${y + 5} l8 -4 l8 4 l-8 4 z M${x + 3} ${y + 6.5} v4 c2.5 2.2 7.5 2.2 10 0 v-4`}
      fill="none"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="stroke-brand-800 dark:stroke-brand-200"
    />
  );
}

export function CoursesArt() {
  return (
    <ArtPanel>
      <Board>
        {/* The course, open at its second page: a question on what the page says. */}
        <Card x={14} y={46} w={348} h={278}>
          <rect
            x={15}
            y={47}
            width={346}
            height={34}
            rx={11}
            className="fill-brand-100 dark:fill-brand-900"
          />
          <rect
            x={15}
            y={68}
            width={346}
            height={13}
            className="fill-brand-100 dark:fill-brand-900"
          />
          <path d="M15 81 h346" strokeWidth={1.5} className={INK} />
          <Cap x={30} y={57} />
          <T x={54} y={69} size={13} weight={700}>
            Team Policies Check
          </T>
          <T x={346} y={69} size={11} tone="quiet" anchor="end">
            Page 2 of 7
          </T>

          <Label x={30} y={106}>
            CHECK WHAT STUCK
          </Label>
          <T x={30} y={128} size={14} weight={700}>
            Your team wants lunch to celebrate a
          </T>
          <T x={30} y={146} size={14} weight={700}>
            launch. What can you spend a head?
          </T>

          {OPTIONS.map(([words, right], i) => {
            const y = 160 + i * 42;
            return (
              <g key={words} className="kb-in" style={at(0.4 + i * 0.2)}>
                <rect
                  x={30}
                  y={y}
                  width={316}
                  height={34}
                  rx={9}
                  strokeWidth={right ? 2.25 : 1.25}
                  className={
                    right
                      ? 'fill-brand-50 stroke-brand-700 dark:fill-brand-950 dark:stroke-brand-300'
                      : 'fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-600'
                  }
                />
                <T x={44} y={y + 21.5} size={12} weight={right ? 700 : 500}>
                  {words}
                </T>
                {right ? <Tick cx={328} cy={y + 17} r={8} delay={1.4} /> : null}
              </g>
            );
          })}
          <T x={30} y={298} size={11} weight={600} tone="brand">
            Right. The Expenses page, under Team Lunches.
          </T>
        </Card>

        {/* How far the team has got: passed of the people it is for. */}
        <Card x={378} y={104} w={128} h={150}>
          <Label x={394} y={128}>
            THE TEAM
          </Label>
          <circle
            cx={442}
            cy={178}
            r={30}
            fill="none"
            strokeWidth={7}
            className="stroke-slate-200 dark:stroke-slate-700"
          />
          {/* 12 of 18 passed: two thirds of the ring, from the top. */}
          <circle
            cx={442}
            cy={178}
            r={30}
            fill="none"
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray="125.7 188.5"
            transform="rotate(-90 442 178)"
            className="stroke-brand-500 dark:stroke-brand-400"
          />
          <T x={442} y={184} size={16} weight={700} anchor="middle">
            12/18
          </T>
          <T x={442} y={234} size={11} weight={600} tone="quiet" anchor="middle">
            have passed
          </T>
        </Card>

        {/* An agent's view of the same courses, from the command line. */}
        <g className="kb-in" style={at(0.2)}>
          <rect
            x={236}
            y={12}
            width={272}
            height={30}
            rx={9}
            strokeWidth={1.5}
            className="fill-slate-900 stroke-slate-900 dark:fill-slate-800 dark:stroke-slate-600"
          />
          <text x={250} y={31} fontSize={11.5} fontFamily={MONO} className="fill-brand-300">
            $ liveknowledge courses Handbook
          </text>
        </g>

        {/* A page in the course changed: the people who had passed it read it again. */}
        <g className="kb-in" style={at(1.8)}>
          <rect x={33} y={315} width={330} height={42} rx={12} className="fill-brand-400" />
          <rect
            x={28}
            y={310}
            width={330}
            height={42}
            rx={12}
            strokeWidth={1.75}
            className="fill-white stroke-slate-900 dark:fill-slate-800 dark:stroke-slate-200"
          />
          <circle cx={48} cy={331} r={5} className="fa-pulse fill-orange-500" />
          <T x={62} y={335} size={12} weight={600}>
            Expenses changed: 11 asked to read it again
          </T>
        </g>
      </Board>
    </ArtPanel>
  );
}
