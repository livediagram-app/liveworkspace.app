import { BANNER } from '@livemanage/ui/scene/banner';
import { AppWindow, CARD, INK, Scene, SOFT } from '@livemanage/ui/scene/kit';
import { MOOD_Y, MoodLine } from '@livemanage/ui/scene/mood-line';
import { MOOD_NAME, MOODS } from '@livemanage/ui/scene/mood';

const MONTHS = ['Jan', 'Mar', 'May', 'Jul', 'Sep', 'Nov'];

// Where each kind fell in the year, as a percentage across it.
const LANES = [
  { name: 'Performance', dot: 'bg-[#2563eb] dark:bg-[#60a5fa]', at: [12, 31, 48, 62, 79, 84, 94] },
  { name: 'Meetings', dot: 'bg-[#0f766e] dark:bg-[#2dd4bf]', at: [8, 27, 55, 90] },
  { name: 'Comments', dot: 'bg-slate-500 dark:bg-slate-400', at: [18, 36, 40, 66, 73] },
];

export function Lanes() {
  return (
    <div className="space-y-2.5">
      {LANES.map((lane) => (
        <div key={lane.name} className="flex items-center gap-3">
          <span className={`w-22 shrink-0 text-xs ${SOFT}`}>{lane.name}</span>
          <span className="relative h-5 flex-1 rounded-full bg-slate-100 dark:bg-slate-800">
            {lane.at.map((x) => (
              <span
                key={x}
                className={`absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${lane.dot}`}
                style={{ left: `${x}%` }}
              />
            ))}
          </span>
        </div>
      ))}
    </div>
  );
}

const FACTS = [
  ['18', 'Catchups this year'],
  ['Every 13 days', 'Your usual gap'],
  ['Migration', 'Came up most'],
] as const;

export function YearScene() {
  return (
    <Scene label="Priya’s year: how each catchup felt from January to December, a dip in September, and her performance, meetings and comments below it">
      <AppWindow tab="Year">
        <div className="space-y-3 p-3 @lg:p-4">
          <div className={`overflow-hidden rounded-2xl ${BANNER}`}>
            <div className="flex gap-2 px-4 pt-4">
              <div className="relative h-52 w-11 shrink-0 text-[11px] font-medium text-[#f7ecc9]">
                {MOODS.map((mood) => (
                  <span
                    key={mood}
                    className="absolute -translate-y-1/2"
                    style={{ top: `${MOOD_Y[mood]}%` }}
                  >
                    {MOOD_NAME[mood]}
                  </span>
                ))}
              </div>
              <MoodLine
                tone="cream"
                dots
                faces={[3, 8, 11, 15, 17]}
                faceSize={26}
                className="relative h-52 flex-1"
              />
            </div>
            <div className="flex justify-around pb-3 pl-14 text-[11px] font-medium text-[#f7ecc9]">
              {MONTHS.map((m) => (
                <span key={m}>{m}</span>
              ))}
            </div>
          </div>
          <div className={`p-4 ${CARD}`}>
            <Lanes />
          </div>
          <div className="grid grid-cols-3 gap-3">
            {FACTS.map(([big, small]) => (
              <div key={small} className={`p-3 ${CARD}`}>
                <p className={`truncate text-sm font-bold ${INK}`}>{big}</p>
                <p className={`text-xs ${SOFT}`}>{small}</p>
              </div>
            ))}
          </div>
        </div>
      </AppWindow>
    </Scene>
  );
}
