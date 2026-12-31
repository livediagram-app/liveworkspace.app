import {
  GOLD_FILL,
  INK,
  Label,
  LINE,
  Panel,
  Pill,
  Scene,
  SOFT,
  Verdict,
} from '@livepeople/ui/scene/kit';

const SCALE = ['Well Below', 'Below', 'On Track', 'Strong', 'Outstanding'] as const;

export function RatingScale({ picked, names = true }: { picked: number; names?: boolean }) {
  return (
    <div className="flex gap-1.5">
      {SCALE.map((name, i) => (
        <span
          key={name}
          className={`flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-lg px-1 py-2 text-center ${i + 1 === picked ? GOLD_FILL : `border ${LINE} ${SOFT}`}`}
        >
          <span className="text-base font-bold leading-none">{i + 1}</span>
          {names ? <span className="w-full truncate text-[11px] font-medium">{name}</span> : null}
        </span>
      ))}
    </div>
  );
}

const COUNTS = [
  ['12', 'Catchups'],
  ['5', 'Performance'],
  ['3', 'Meetings'],
  ['4', 'Comments'],
] as const;

export function ReviewScene() {
  return (
    <Scene label="A half year review of Priya: the records it pulled in, a rating of 4, Strong, on a scale of 1 to 5, her strengths, and a pinned highlight">
      <Panel
        title="Review, July to December"
        aside={
          <Pill tone="bg-[#fdf5c4] text-[#7d5a00] dark:bg-[#473607] dark:text-[#fcd34d]">
            <span className="text-optical-line">In Progress</span>
          </Pill>
        }
      >
        <div className="space-y-5 p-5">
          <div
            className={`grid grid-cols-4 divide-x rounded-xl border ${LINE} divide-slate-200 dark:divide-slate-700`}
          >
            {COUNTS.map(([n, what]) => (
              <div key={what} className="px-1 py-2.5 text-center">
                <p className={`text-lg font-bold leading-tight ${INK}`}>{n}</p>
                <p className={`truncate text-[11px] ${SOFT}`}>{what}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <Label>Rating</Label>
            <RatingScale picked={4} />
          </div>
          <div className="grid gap-4 @md:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Strengths</Label>
              <p className={`text-[13px] leading-relaxed ${INK}`}>
                Leads calmly through change, and brings others with her.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label>Areas to Improve</Label>
              <p className={`text-[13px] leading-relaxed ${INK}`}>
                Writing things down before the deadline, not after.
              </p>
            </div>
          </div>
          <div className={`space-y-2 border-t pt-4 ${LINE}`}>
            <Label>Pinned Highlight</Label>
            <div className="flex items-center justify-between gap-3">
              <p className={`text-[13px] font-semibold ${INK}`}>Led the Checkout Migration</p>
              <Verdict good />
            </div>
          </div>
        </div>
      </Panel>
    </Scene>
  );
}
