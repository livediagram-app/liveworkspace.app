import { Banner } from '@livemanage/ui/scene/banner';
import { AppWindow, CARD, GOLD, INK, Pill, Scene, SOFT, Tick } from '@livemanage/ui/scene/kit';

const PHASES: readonly { title: string; steps: readonly (readonly [string, boolean])[] }[] = [
  { title: 'Understand the Role', steps: [['Read what a staff engineer does here', true]] },
  {
    title: 'Show It in the Work',
    steps: [
      ['Lead the checkout migration', true],
      ['Mentor someone through a launch', false],
      ['Present phase two to the design leads', false],
    ],
  },
  { title: 'Make the Case', steps: [['Gather examples for the review', false]] },
];

/** How much of a phase is done, as a bar. */
export function PhaseBar({ done, of }: { done: number; of: number }) {
  return (
    <span className="block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
      <span
        className="block h-full rounded-full bg-[#f5c518]"
        style={{ width: `${(100 * done) / of}%` }}
      />
    </span>
  );
}

export function JourneysScene() {
  const next = PHASES.flatMap((p) => p.steps).find(([, done]) => !done)?.[0];
  return (
    <Scene label="Priya’s journey, Preparing for Promotion: three phases, each in a box with its steps, two of five steps done and the next one marked">
      <AppWindow tab="Journeys">
        <div className="space-y-3 p-3 @lg:p-4">
          <Banner />
          <div className={`space-y-3 p-4 ${CARD}`}>
            <div className="flex items-center justify-between gap-3">
              <p className={`text-base font-semibold ${INK}`}>Preparing for Promotion</p>
              <span className={`text-xs ${SOFT}`}>2 of 5 steps</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {PHASES.map(({ title, steps }) => (
                <PhaseBar
                  key={title}
                  done={steps.filter(([, done]) => done).length}
                  of={steps.length}
                />
              ))}
            </div>
          </div>
          {PHASES.map(({ title, steps }) => (
            <div key={title} className={`space-y-2.5 p-4 ${CARD}`}>
              <p className={`text-[13px] font-semibold ${INK}`}>{title}</p>
              {steps.map(([step, done]) => (
                <div key={step} className="flex items-start gap-2.5 text-[13px] leading-snug">
                  <Tick done={done} />
                  <p className={`min-w-0 flex-1 ${done ? `line-through ${SOFT}` : INK}`}>{step}</p>
                  {step === next ? <Pill tone={GOLD}>Next</Pill> : null}
                </div>
              ))}
            </div>
          ))}
        </div>
      </AppWindow>
    </Scene>
  );
}
